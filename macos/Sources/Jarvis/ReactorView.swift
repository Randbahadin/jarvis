#if os(macOS)
import SwiftUI

struct ReactorView: View {
    var phase: Phase
    var action: () -> Void
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        Button(action: action) {
            TimelineView(.animation(minimumInterval: reduceMotion ? 60 : 1.0 / 30.0)) { timeline in
                Canvas { context, size in
                    let center = CGPoint(x: size.width / 2, y: size.height / 2)
                    let radius = min(size.width, size.height) / 2
                    let speed: Double
                    switch phase {
                    case .listening: speed = 0.9
                    case .thinking: speed = 2.4
                    case .speaking: speed = 0.45
                    case .idle: speed = 0.13
                    }
                    let angle = reduceMotion ? 0 : timeline.date.timeIntervalSinceReferenceDate * speed
                    var ticks = Path()
                    for index in 0..<60 {
                        let major = index % 5 == 0
                        let theta = (Double(index) / 60) * .pi * 2 - .pi / 2 + angle
                        let inner = radius * (major ? 0.78 : 0.84)
                        let outer = radius * 0.94
                        ticks.move(to: CGPoint(x: center.x + cos(theta) * inner, y: center.y + sin(theta) * inner))
                        ticks.addLine(to: CGPoint(x: center.x + cos(theta) * outer, y: center.y + sin(theta) * outer))
                    }
                    context.stroke(ticks, with: .color(phase == .idle ? LabColor.arcDeep : LabColor.arc), lineWidth: 1.4)

                    var ring = Path()
                    ring.addEllipse(in: CGRect(x: center.x - radius * 0.62, y: center.y - radius * 0.62, width: radius * 1.24, height: radius * 1.24))
                    context.stroke(ring, with: .color(LabColor.arc.opacity(0.7)), style: StrokeStyle(lineWidth: 1.2, dash: [6, 10]))

                    var core = Path()
                    core.addEllipse(in: CGRect(x: center.x - radius * 0.22, y: center.y - radius * 0.22, width: radius * 0.44, height: radius * 0.44))
                    context.stroke(core, with: .color(LabColor.arc), lineWidth: 3)
                    var dot = Path()
                    dot.addEllipse(in: CGRect(x: center.x - 7, y: center.y - 7, width: 14, height: 14))
                    context.fill(dot, with: .color(LabColor.arc))
                }
            }
            .frame(width: 280, height: 280)
            .background(
                Circle()
                    .fill(RadialGradient(colors: [LabColor.arc.opacity(phase == .idle ? 0.12 : 0.28), .clear], center: .center, startRadius: 10, endRadius: 150))
            )
        }
        .buttonStyle(.plain)
        .disabled(phase == .thinking)
        .accessibilityLabel(phase == .listening ? "Stop listening" : "Speak to Jarvis")
    }
}
#endif
