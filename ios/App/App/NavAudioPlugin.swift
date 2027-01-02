import Foundation
import Capacitor
import AVFoundation
import AudioToolbox

/// The navigation voice's way of being heard, as Apple Maps and Google Maps do it: while a direction is spoken, the music (or podcast) is turned down underneath it and
/// the audio is marked as a spoken prompt, and when it ends the music comes back up. Without this, the voice has to compete with the music at the same level.
///   NavAudio.duck({ on })    music down under the voice (true), music back up (false)
///   NavAudio.volume()        { volume } the phone's own volume, 0 to 1
///   NavAudio.say({ text, names, lang, rate, semitones, growl, growlHz, bass, room, breath, purr, hiss, drawS, loud, whisper })   speaks in a CHARACTER voice: the phone's own voice makes the sound, which is filtered before it is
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
        let tone = Float(call.getDouble("pitch") ?? 1)
        let semitones = call.getDouble("semitones") ?? 0
        let growl = Float(call.getDouble("growl") ?? 0)
        let bass = Float(call.getDouble("bass") ?? 0)
        let room = Float(call.getDouble("room") ?? 0)
        let timbre = Timbre(growlHz: Float(call.getDouble("growlHz") ?? 68), breath: Float(call.getDouble("breath") ?? 0),
                            purr: Float(call.getDouble("purr") ?? 0), hiss: Float(call.getDouble("hiss") ?? 0), drawS: Float(call.getDouble("drawS") ?? 0), loud: Float(call.getDouble("loud") ?? 0), whisper: Float(call.getDouble("whisper") ?? 0))
        DispatchQueue.main.async {
            self.line += 1
            let mine = self.line
            self.speaker.stopSpeaking(at: .immediate)
            self.finish()
            self.waiting = call
            let u = AVSpeechUtterance(string: text)
            let spoken = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix(String(lang.prefix(2))) }   // (the voices of the language asked for)
            u.voice = names.compactMap { n in spoken.first { $0.name.lowercased().hasPrefix(n) } }.first ?? AVSpeechSynthesisVoice(language: lang)
            u.pitchMultiplier = max(0.5, min(2, tone))
            u.rate = max(AVSpeechUtteranceMinimumSpeechRate, min(AVSpeechUtteranceMaximumSpeechRate, AVSpeechUtteranceDefaultSpeechRate * Float(rate)))
            var samples: [Float] = []
            var sampleRate: Double = 0
            var done = false
            var heard = Date()                  // (when the last piece of sound arrived)
            let play = {
                guard !done, mine == self.line else { return }
                done = true
                if samples.isEmpty { self.finish("no sound from this voice"); return }
                self.play(samples, sampleRate, mine, semitones: semitones, growl: growl, bass: bass, room: room, timbre: timbre)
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

    /// What sets one race's throat apart: how fast the growl shakes, how much breath is in it, a cat's purr, how sharp the hissing sounds are and how long they are held.
    private struct Timbre { let growlHz, breath, purr, hiss, drawS, loud, whisper: Float }

    /// Holds the "s" sounds longer (an Argonian's draw). They are found by their sound (nearly all of it very high), so no word is ever respelt: each run of them is
    /// followed by `extra` times more of itself, faded in piece over piece.
    private func drawnOut(_ raw: [Float], _ hz: Double, _ extra: Float) -> [Float] {
        let size = max(64, Int(hz * 0.01))                       // (ten thousandths of a second)
        var hissing: [Bool] = []
        var start = 0
        while start + size <= raw.count {
            var all: Float = 0, sharp: Float = 0
            for i in (start + 1)..<(start + size) { all += raw[i] * raw[i]; let d = raw[i] - raw[i - 1]; sharp += d * d }
            hissing.append(all / Float(size) > 0.00004 && sharp > all * 0.9)
            start += size
        }
        var out: [Float] = []
        out.reserveCapacity(raw.count * 3 / 2)
        var from = 0, frame = 0
        while frame < hissing.count {
            if !hissing[frame] { frame += 1; continue }
            var end = frame
            while end < hissing.count && hissing[end] { end += 1 }
            let a = frame * size, b = end * size
            frame = end
            if end * size - a < size * 4 { continue }            // (too short to be an "s": a "t" or a "k")
            out += raw[from..<b]
            from = b
            // the middle of the hiss is laid on again, each piece fading in over the last so that no join is heard
            let lo = a + (b - a) / 4, piece = (b - a) / 2, fade = piece / 3
            var left = Int(Float(b - a) * extra)
            while left > 0 && piece > size {
                let at = out.count - fade
                for i in 0..<fade { let t = Float(i) / Float(fade); out[at + i] = out[at + i] * (1 - t).squareRoot() + raw[lo + i] * t.squareRoot() }
                let more = min(left, piece - fade)
                out += raw[(lo + fade)..<(lo + fade + more)]
                left -= more
            }
        }
        out += raw[from...]
        return out
    }

    /// THE WHISPER: each short slice of the speech is built again from the strengths of its tones with their timing thrown to chance, which takes the voice's pitch out
    /// and leaves the shape of the words. `amount` is how much of the result is whisper (the rest the voice as it was).
    private func whispered(_ x: [Float], _ amount: Float) -> [Float] {
        let n = 256, hop = 64
        if x.count <= n { return x }
        let cs = (0..<n).map { Float(cos(2 * Double.pi * Double($0) / Double(n))) }
        let sn = (0..<n).map { Float(sin(2 * Double.pi * Double($0) / Double(n))) }
        let window = cs.map { 0.5 - 0.5 * $0 }
        var out = [Float](repeating: 0, count: x.count), frame = [Float](repeating: 0, count: n), built = [Float](repeating: 0, count: n)
        var start = 0
        while start + n <= x.count {
            var energy: Float = 0
            for i in 0..<n { frame[i] = x[start + i] * window[i]; energy += frame[i] * frame[i] }
            if energy > 0.0001 {
                for i in 0..<n { built[i] = 0 }
                for k in 1..<(n / 2) {
                    var re: Float = 0, im: Float = 0
                    for i in 0..<n { let a = (k * i) & (n - 1); re += frame[i] * cs[a]; im -= frame[i] * sn[a] }
                    let strength = (re * re + im * im).squareRoot(), turn = Int.random(in: 0..<n)
                    for i in 0..<n { built[i] += strength * cs[(k * i + turn) & (n - 1)] }
                }
                for i in 0..<n { out[start + i] += built[i] * window[i] * (2 / Float(n)) / 1.5 }
            }
            start += hop
        }
        // as loud as what it was made from
        let was = x.reduce(0) { $0 + $1 * $1 }, now = out.reduce(0) { $0 + $1 * $1 }
        let level = now > 0 ? (was / now).squareRoot() : 0
        return zip(x, out).map { $0 * (1 - amount) + $1 * level * amount }
    }

    private func play(_ spoken: [Float], _ hz: Double, _ mine: Int, semitones: Double, growl: Float, bass: Float, room: Float, timbre: Timbre) {
        let drawn = timbre.drawS > 0 ? drawnOut(spoken, hz, timbre.drawS) : spoken
        let made = timbre.whisper > 0 ? whispered(drawn, timbre.whisper) : drawn
        // the phone hands its speech over quietly: it is brought up to full strength before anything else is done to it
        let peak = made.reduce(Float(0)) { max($0, abs($1)) }
        let raw = peak > 0.01 ? made.map { $0 * min(6, 0.97 / peak) } : made
        guard let format = AVAudioFormat(standardFormatWithSampleRate: hz, channels: 1),
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(raw.count)),
              let out = buffer.floatChannelData?[0] else { finish("could not prepare the sound"); return }
        buffer.frameLength = AVAudioFrameCount(raw.count)
        // THE GROWL: the loudness is shaken some tens of times a second, unevenly, which is heard as a rough throat, and then pressed a little so that it grates.
        // THE PURR is a slower, rounder shaking that swells and fades. THE BREATH is a whisper of noise that rises and falls with the words.
        var phase: Float = 0, purring: Float = 0, loud: Float = 0, last: Float = 0
        for i in 0..<raw.count {
            let wobble = 1 + 0.18 * sin(Float(i) / Float(hz) * 2 * .pi * 7)
            phase += 2 * .pi * timbre.growlHz * wobble / Float(hz)
            let rough = raw[i] * (1 - growl * (0.5 + 0.5 * sin(phase)))
            var s = tanh(rough * (1 + 1.6 * growl)) / (1 + 0.5 * growl)
            if timbre.purr > 0 {
                let t = Float(i) / Float(hz)
                purring += 2 * .pi * 26 / Float(hz)
                s *= 1 - timbre.purr * (0.6 + 0.4 * sin(t * 2 * .pi * 1.3)) * (0.5 + 0.5 * sin(purring))
            }
            if timbre.breath > 0 {
                let level = abs(raw[i])
                loud += (level - loud) * (level > loud ? 0.02 : 0.002)
                let noise = Float.random(in: -1...1)
                s += (noise - last) * loud * timbre.breath
                last = noise
            }
            out[i] = max(-1, min(1, s))
        }
        let engine = AVAudioEngine(), player = AVAudioPlayerNode()
        let pitch = AVAudioUnitTimePitch(); pitch.pitch = Float(semitones * 100)
        let eq = AVAudioUnitEQ(numberOfBands: 2)
        eq.bands[0].filterType = .lowShelf; eq.bands[0].frequency = 220; eq.bands[0].gain = bass; eq.bands[0].bypass = false
        eq.bands[1].filterType = .highShelf; eq.bands[1].frequency = 4200; eq.bands[1].gain = timbre.hiss; eq.bands[1].bypass = timbre.hiss == 0
        let reverb = AVAudioUnitReverb(); reverb.loadFactoryPreset(.mediumRoom); reverb.wetDryMix = room
        for node in [player, pitch, eq, reverb] as [AVAudioNode] { engine.attach(node) }
        engine.connect(player, to: pitch, format: format)
        engine.connect(pitch, to: eq, format: format)
        engine.connect(eq, to: reverb, format: format)
        // LOUDER, for a voice that asks for it (decibels): raised and then held under a limiter, so that it is loud without crackling
        if timbre.loud > 0 {
            let limiter = AVAudioUnitEffect(audioComponentDescription: AudioComponentDescription(componentType: kAudioUnitType_Effect, componentSubType: kAudioUnitSubType_PeakLimiter, componentManufacturer: kAudioUnitManufacturer_Apple, componentFlags: 0, componentFlagsMask: 0))
            AudioUnitSetParameter(limiter.audioUnit, kLimiterParam_PreGain, kAudioUnitScope_Global, 0, timbre.loud, 0)
            engine.attach(limiter)
            engine.connect(reverb, to: limiter, format: format)
            engine.connect(limiter, to: engine.mainMixerNode, format: format)
        } else {
            engine.connect(reverb, to: engine.mainMixerNode, format: format)
        }
        do { try engine.start() } catch { finish("the sound engine would not start"); return }
        self.engine = engine; self.player = player
        player.scheduleBuffer(buffer, at: nil, options: [], completionCallbackType: .dataPlayedBack) { _ in
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { if mine == self.line { self.finish() } }   // (the room's echo is let die)
        }
        player.play()
    }
}
