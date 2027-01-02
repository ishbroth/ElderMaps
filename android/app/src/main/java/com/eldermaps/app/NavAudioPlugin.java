package com.eldermaps.app;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioTrack;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Locale;

/**
 * The road's voice on Android (the counterpart of ios NavAudioPlugin.swift). The app's web view has no speech of its own, so the phone's speech engine makes the sound
 * into a file, which is brought up to full strength, made louder (and rougher, for a growl) and played as a navigation prompt with any music turned down under it.
 *   NavAudio.duck({ on })    music down under the voice (true), back up (false)
 *   NavAudio.volume()        { volume } the phone's media volume, 0 to 1
 *   NavAudio.say({ text, lang, rate, pitch, semitones, growl, growlHz, bass, loud })   resolves when the line has been heard
 *   NavAudio.hush()          stops the voice
 */
@CapacitorPlugin(name = "NavAudio")
public class NavAudioPlugin extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech tts;
    private boolean ready = false;
    private Runnable whenReady;
    private int line = 0;                 // (which line is current: a newer one or a hush makes the older one's work stop)
    private PluginCall waiting;
    private AudioTrack track;
    private AudioFocusRequest focus;

    private static AudioAttributes attributes() {
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    }

    private AudioManager audio() {
        return (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
    }

    private void setDuck(boolean on) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        if (on && focus == null) {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(attributes()).build();
            audio().requestAudioFocus(focus);
        } else if (!on && focus != null) {
            audio().abandonAudioFocusRequest(focus);
            focus = null;
        }
    }

    @PluginMethod
    public void duck(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        main.post(() -> { setDuck(on); call.resolve(); });
    }

    @PluginMethod
    public void volume(PluginCall call) {
        com.getcapacitor.JSObject out = new com.getcapacitor.JSObject();
        out.put("volume", audio().getStreamVolume(AudioManager.STREAM_MUSIC) / (double) Math.max(1, audio().getStreamMaxVolume(AudioManager.STREAM_MUSIC)));
        call.resolve(out);
    }

    private void stop() {
        if (tts != null) tts.stop();
        if (track != null) { track.release(); track = null; }
    }

    private void finish(String error) {
        stop();
        PluginCall call = waiting;
        waiting = null;
        if (call == null) return;
        if (error != null) call.reject(error); else call.resolve();
    }

    @PluginMethod
    public void hush(PluginCall call) {
        main.post(() -> { line++; whenReady = null; finish(null); call.resolve(); });
    }

    @PluginMethod
    public void say(PluginCall call) {
        main.post(() -> {
            line++;
            final int mine = line;
            finish(null);
            waiting = call;
            Runnable speak = () -> { if (mine == line) write(call, mine); };
            if (ready) { speak.run(); return; }
            whenReady = speak;
            if (tts != null) return;
            tts = new TextToSpeech(getContext(), status -> main.post(() -> {
                if (status != TextToSpeech.SUCCESS) { tts = null; finish("no speech engine on this phone"); return; }
                ready = true;
                if (whenReady != null) { whenReady.run(); whenReady = null; }
            }));
        });
    }

    private void write(PluginCall call, int mine) {
        String text = call.getString("text", "");
        Locale locale = Locale.forLanguageTag(call.getString("lang", "en-GB").replace('_', '-'));
        if (tts.isLanguageAvailable(locale) < TextToSpeech.LANG_AVAILABLE) locale = Locale.US;
        tts.setLanguage(locale);
        tts.setSpeechRate(call.getFloat("rate", 1f));
        double tone = call.getFloat("pitch", 1f) * Math.pow(2, call.getFloat("semitones", 0f) / 12.0);
        tts.setPitch((float) Math.max(0.35, Math.min(2.0, tone)));
        final float growl = call.getFloat("growl", 0f), growlHz = call.getFloat("growlHz", 68f), bass = call.getFloat("bass", 0f), loud = call.getFloat("loud", 9f);
        final File file = new File(getContext().getCacheDir(), "road-voice-" + mine + ".wav");
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) {
                if (!id.equals("road-" + mine)) return;
                try {
                    final Sound sound = read(file);
                    shape(sound, growl, growlHz, bass, loud);
                    main.post(() -> { if (mine == line) play(sound, mine); });
                } catch (IOException e) {
                    main.post(() -> { if (mine == line) finish("the voice could not be read"); });
                } finally {
                    file.delete();
                }
            }
            @Override public void onError(String id) { main.post(() -> { if (mine == line) finish("no sound from this voice"); }); }
        });
        if (tts.synthesizeToFile(text, null, file, "road-" + mine) != TextToSpeech.SUCCESS) finish("no sound from this voice");
    }

    private static final class Sound {
        short[] samples;
        int hz;
    }

    /** The speech engine's file: 16-bit sound in a WAV wrapping (the first channel is taken). */
    private static Sound read(File file) throws IOException {
        byte[] all = new byte[(int) file.length()];
        try (FileInputStream in = new FileInputStream(file)) {
            int got = 0;
            while (got < all.length) { int n = in.read(all, got, all.length - got); if (n < 0) break; got += n; }
        }
        ByteBuffer b = ByteBuffer.wrap(all).order(ByteOrder.LITTLE_ENDIAN);
        int at = 12, channels = 1, hz = 0, bits = 16;
        while (at + 8 <= all.length) {
            String name = new String(all, at, 4);
            int size = b.getInt(at + 4);
            if (name.equals("fmt ")) { channels = b.getShort(at + 10); hz = b.getInt(at + 12); bits = b.getShort(at + 22); }
            if (name.equals("data")) {
                if (bits != 16 || hz <= 0 || channels < 1) break;
                if (size <= 0 || at + 8 + size > all.length) size = all.length - at - 8;
                Sound s = new Sound();
                s.hz = hz;
                s.samples = new short[size / 2 / channels];
                for (int i = 0; i < s.samples.length; i++) s.samples[i] = b.getShort(at + 8 + i * 2 * channels);
                if (s.samples.length == 0) break;
                return s;
            }
            at += 8 + size + (size & 1);
        }
        throw new IOException("not a sound file");
    }

    /** Brought up to full strength, given its growl and its bass, then raised by `loud` decibels and rounded off softly at the top so that it does not crackle. */
    private static void shape(Sound s, float growl, float growlHz, float bass, float loud) {
        float peak = 0.01f;
        for (short v : s.samples) peak = Math.max(peak, Math.abs(v) / 32768f);
        float full = Math.min(6f, 0.97f / peak), gain = (float) Math.pow(10, loud / 20.0), lift = (float) Math.pow(10, bass / 20.0) - 1;
        float low = 0, k = (float) (1 - Math.exp(-2 * Math.PI * 220 / s.hz));
        double phase = 0;
        for (int i = 0; i < s.samples.length; i++) {
            float v = s.samples[i] / 32768f * full;
            phase += 2 * Math.PI * growlHz * (1 + 0.18 * Math.sin(i / (double) s.hz * 2 * Math.PI * 7)) / s.hz;
            if (growl > 0) v *= 1 - growl * (0.5f + 0.5f * (float) Math.sin(phase));
            low += (v - low) * k;
            v += low * lift * 0.6f;
            s.samples[i] = (short) (Math.tanh(v * gain * 0.8) * 32000);
        }
    }

    private void play(Sound s, int mine) {
        try {
            track = new AudioTrack(attributes(),
                    new AudioFormat.Builder().setSampleRate(s.hz).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build(),
                    s.samples.length * 2, AudioTrack.MODE_STATIC, AudioManager.AUDIO_SESSION_ID_GENERATE);
            track.write(s.samples, 0, s.samples.length);
            track.play();
        } catch (RuntimeException e) {
            finish("the voice could not be played");
            return;
        }
        main.postDelayed(() -> { if (mine == line) finish(null); }, s.samples.length * 1000L / s.hz + 150);
    }
}
