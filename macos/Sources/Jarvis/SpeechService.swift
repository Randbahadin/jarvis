#if os(macOS)
import AVFoundation
import Foundation
import Speech

@MainActor
final class SpeechService: NSObject, AVSpeechSynthesizerDelegate {
    var onStart: () -> Void = {}
    var onEnd: () -> Void = {}
    var onPartial: (String) -> Void = { _ in }
    var onFinal: (String) -> Void = { _ in }
    var onHearError: (String) -> Void = { _ in }

    private let synth = AVSpeechSynthesizer()
    private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-GB"))
    private let engine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var tapInstalled = false
    private(set) var listening = false

    override init() {
        super.init()
        synth.delegate = self
    }

    func speak(_ text: String) {
        stopSpeaking()
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = Self.britishVoice()
        utterance.rate = 0.46
        utterance.pitchMultiplier = 0.92
        synth.speak(utterance)
    }

    func stopSpeaking() {
        if synth.isSpeaking { synth.stopSpeaking(at: .immediate) }
    }

    static func britishVoice() -> AVSpeechSynthesisVoice? {
        let voices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language.hasPrefix("en-GB") }
        return voices.first { $0.name.localizedCaseInsensitiveContains("daniel") && $0.quality == .premium }
            ?? voices.first { $0.name.localizedCaseInsensitiveContains("daniel") }
            ?? voices.first { voice in
                ["arthur", "gordon"].contains { voice.name.localizedCaseInsensitiveContains($0) }
            }
            ?? voices.first
            ?? AVSpeechSynthesisVoice(language: "en-GB")
    }

    static func voiceName() -> String {
        britishVoice()?.name ?? "Browser voice unavailable"
    }

    func toggleListening() {
        if listening { stopListening() } else { startListening() }
    }

    func startListening() {
        stopSpeaking()
        SFSpeechRecognizer.requestAuthorization { [weak self] status in
            Task { @MainActor in
                guard let self else { return }
                guard status == .authorized else {
                    self.onHearError("The microphone is blocked. Allow Speech Recognition for Jarvis in System Settings, or type.")
                    return
                }
                self.beginEngine()
            }
        }
    }

    func stopListening() {
        request?.endAudio()
        engine.stop()
        if tapInstalled {
            engine.inputNode.removeTap(onBus: 0)
            tapInstalled = false
        }
        task?.cancel()
        request = nil
        task = nil
        listening = false
    }

    private func beginEngine() {
        guard let recognizer, recognizer.isAvailable else {
            onHearError("This Mac can't hear you yet. Type instead, or turn on Dictation in System Settings.")
            return
        }
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = true
        if recognizer.supportsOnDeviceRecognition {
            request.requiresOnDeviceRecognition = true
        }
        self.request = request
        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        guard format.sampleRate > 0, format.channelCount > 0 else {
            onHearError("The microphone didn't start. Try again, or type.")
            return
        }
        if tapInstalled {
            input.removeTap(onBus: 0)
            tapInstalled = false
        }
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
            request.append(buffer)
        }
        tapInstalled = true
        do {
            try engine.start()
        } catch {
            onHearError("The microphone didn't start. Try again, or type.")
            return
        }
        listening = true
        task = recognizer.recognitionTask(with: request) { [weak self] result, error in
            Task { @MainActor in
                guard let self else { return }
                if let result {
                    let text = result.bestTranscription.formattedString
                    if result.isFinal {
                        self.stopListening()
                        if !text.isEmpty { self.onFinal(text) }
                    } else {
                        self.onPartial(text)
                    }
                }
                if error != nil && self.listening {
                    self.stopListening()
                    self.onHearError("The microphone stopped. Try again, or type.")
                }
            }
        }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didStart utterance: AVSpeechUtterance) {
        Task { @MainActor in onStart() }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        Task { @MainActor in onEnd() }
    }

    nonisolated func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didCancel utterance: AVSpeechUtterance) {
        Task { @MainActor in onEnd() }
    }
}
#endif
