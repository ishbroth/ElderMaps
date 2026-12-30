import Foundation
import Capacitor
import AVFoundation

/// The navigation voice's way of being heard, as Apple Maps and Google Maps do it: while a direction is spoken, the music (or podcast) is turned down underneath it and
/// the audio is marked as a spoken prompt, and when it ends the music comes back up. Without this, the voice has to compete with the music at the same level.
///   NavAudio.duck({ on })    music down under the voice (true), music back up (false)
///   NavAudio.volume()        { volume } the phone's own volume, 0 to 1
///   NavAudio.say({ text, names, lang, rate, semitones, growl, bass, room })   speaks in a CHARACTER voice: the phone's own voice makes the sound, which is filtered before it is
///                            played (the web's speech cannot be filtered). Resolves when the line is done; rejects when the phone's voice gives no sound, so the app speaks it the old way.
///   NavAudio.hush()          stops a character voice
@objc(NavAudioPlugin)
public class NavAudioPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NavAudioPlugin"
    public let jsName = "NavAudio"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "duck", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "volume", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "say", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hush", returnType: CAPPluginReturnPromise),
    ]

    @objc func duck(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            let session = AVAudioSession.sharedInstance()
            if on {
                try? session.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
                try? session.setActive(true)
            } else {
                // the music is let back up, then the app's usual way of playing (mixed in with whatever else is playing) is restored
                try? session.setActive(false, options: .notifyOthersOnDeactivation)
                try? session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
                try? session.setActive(true)
            }
            call.resolve()
        }
    }

    @objc func volume(_ call: CAPPluginCall) {
        call.resolve(["volume": Double(AVAudioSession.sharedInstance().outputVolume)])
    }

    // MARK: - character voices

    private let speaker = AVSpeechSynthesizer()
    private var engine: AVAudioEngine?
    private var player: AVAudioPlayerNode?
    private var line = 0                       // (which line is current: a newer one or a hush makes the older one's work stop)
    private var waiting: CAPPluginCall?

    private func finish(_ error: String? = nil) {
        player?.stop(); engine?.stop(); player = nil; engine = nil
        if let call = waiting { if let error = error { call.reject(error) } else { call.resolve() } }
        waiting = nil
    }

    @objc func hush(_ call: CAPPluginCall) {
        DispatchQueue.main.async { self.line += 1; self.speaker.stopSpeaking(at: .immediate); self.finish(); call.resolve() }
    }

    @objc func say(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        let names = (call.getString("names") ?? "").lowercased().split(separator: ",").map(String.init)
        let lang = call.getString("lang") ?? "en-US"
        let rate = call.getDouble("rate") ?? 1
        let semitones = call.getDouble("semitones") ?? 0
        let growl = Float(call.getDouble("growl") ?? 0)
        let bass = Float(call.getDouble("bass") ?? 0)
        let room = Float(call.getDouble("room") ?? 0)
        DispatchQueue.main.async {
            self.line += 1
            let mine = self.line
            self.speaker.stopSpeaking(at: .immediate)
            self.finish()
            self.waiting = call
            let u = AVSpeechUtterance(string: text)
            let english = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix("en") }
            u.voice = names.compactMap { n in english.first { $0.name.lowercased().hasPrefix(n) } }.first ?? AVSpeechSynthesisVoice(language: lang)
            u.rate = max(AVSpeechUtteranceMinimumSpeechRate, min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * Float(rate)))
            var samples: [Float] = []
            var sampleRate: Double = 0
            var done = false
            var heard = Date()                  // (when the last piece of sound arrived)
            let play = {
                guard !done, mine == self.line else { return }
                done = true
                if samples.isEmpty { self.finish("no sound from this voice"); return }
                self.play(samples, sampleRate, mine, semitones: semitones, growl: growl, bass: bass, room: room)
            }
            self.speaker.write(u) { buffer in
                guard let pcm = buffer as? AVAudioPCMBuffer else { return }
                let count = Int(pcm.frameLength)
                if count == 0 { DispatchQueue.main.async(execute: play); return }
                // (voices hand over either whole numbers or decimals: both are taken as decimals, first channel only)
                var part = [Float](repeating: 0, count: count)
                let step = pcm.stride
                if let f = pcm.floatChannelData { for i in 0..<count { part[i] = f[0][i * step] } }
                else if let n = pcm.int16ChannelData { for i in 0..<count { part[i] = Float(n[0][i * step]) / 32768 } }
                else if let n = pcm.int32ChannelData { for i in 0..<count { part[i] = Float(n[0][i * step]) / 2147483648 } }
                let hz = pcm.format.sampleRate
                DispatchQueue.main.async { if mine == self.line { samples += part; sampleRate = hz; heard = Date() } }
            }
            // (some voices never say they have finished, and some give nothing at all: once the pieces stop coming the line is played, and with none after three seconds it is given up)
            func watch() {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
                    guard !done, mine == self.line else { return }
                    if Date().timeIntervalSince(heard) > (samples.isEmpty ? 3 : 1.2) { play() } else { watch() }
                }
            }
            watch()
        }
    }

    private func play(_ raw: [Float], _ hz: Double, _ mine: Int, semitones: Double, growl: Float, bass: Float, room: Float) {
        guard let format = AVAudioFormat(standardFormatWithSampleRate: hz, channels: 1),
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(raw.count)),
              let out = buffer.floatChannelData?[0] else { finish("could not prepare the sound"); return }
        buffer.frameLength = AVAudioFrameCount(raw.count)
        // THE GROWL: the loudness is shaken about seventy times a second, unevenly, which is heard as a rough throat, and then pressed a little so that it grates
        var phase: Float = 0
        for i in 0..<raw.count {
            let wobble = 1 + 0.18 * sin(Float(i) / Float(hz) * 2 * .pi * 7)
            phase += 2 * .pi * 68 * wobble / Float(hz)
            let rough = raw[i] * (1 - growl * (0.5 + 0.5 * sin(phase)))
            out[i] = tanh(rough * (1 + 1.6 * growl)) / (1 + 0.5 * growl)
        }
        let engine = AVAudioEngine(), player = AVAudioPlayerNode()
        let pitch = AVAudioUnitTimePitch(); pitch.pitch = Float(semitones * 100)
        let eq = AVAudioUnitEQ(numberOfBands: 1)
        eq.bands[0].filterType = .lowShelf; eq.bands[0].frequency = 220; eq.bands[0].gain = bass; eq.bands[0].bypass = false
        let reverb = AVAudioUnitReverb(); reverb.loadFactoryPreset(.mediumRoom); reverb.wetDryMix = room
        for node in [player, pitch, eq, reverb] as [AVAudioNode] { engine.attach(node) }
        engine.connect(player, to: pitch, format: format)
        engine.connect(pitch, to: eq, format: format)
        engine.connect(eq, to: reverb, format: format)
        engine.connect(reverb, to: engine.mainMixerNode, format: format)
        do { try engine.start() } catch { finish("the sound engine would not start"); return }
        self.engine = engine; self.player = player
        player.scheduleBuffer(buffer, at: nil, options: [], completionCallbackType: .dataPlayedBack) { _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { if mine == self.line { self.finish() } }   // (the room's echo is let die)
        }
        player.play()
    }
}
