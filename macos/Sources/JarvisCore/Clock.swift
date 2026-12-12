import Foundation

public enum PartOfDay: String {
    case morning, afternoon, evening, night
}

public enum ResolvedWhen {
    case due(Date)
    case ask(String)
}

public enum When: Equatable {
    case relative(minutes: Int)
    case tonight
    case tomorrowDefault
    case clock(hour: Int, minute: Int, ampm: String?, tomorrow: Bool)
}

public enum Clock {
    public static func partOfDay(_ now: Date, calendar: Calendar = .current) -> PartOfDay {
        let hour = calendar.component(.hour, from: now)
        if hour < 5 || hour >= 21 { return .night }
        if hour < 12 { return .morning }
        if hour < 17 { return .afternoon }
        return .evening
    }

    public static func greetingWord(_ part: PartOfDay) -> String {
        part == .night ? "Good night" : "Good \(part.rawValue)"
    }

    public static func formatClock(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_GB")
        formatter.dateFormat = "h:mm a"
        return formatter.string(from: date).lowercased()
    }

    public static func formatLong(_ date: Date) -> String {
        let day = DateFormatter()
        day.locale = Locale(identifier: "en_GB")
        day.dateFormat = "EEEE d MMMM"
        return "\(day.string(from: date)), \(formatClock(date))"
    }

    public static func formatWhen(_ date: Date, now: Date, calendar: Calendar = .current) -> String {
        let time = formatClock(date)
        if calendar.isDate(date, inSameDayAs: now) { return "at \(time)" }
        if calendar.isDate(date, inSameDayAs: calendar.date(byAdding: .day, value: 1, to: now) ?? now) {
            return "tomorrow at \(time)"
        }
        let weekday = DateFormatter()
        weekday.locale = Locale(identifier: "en_GB")
        weekday.dateFormat = "EEEE"
        return "\(weekday.string(from: date)) at \(time)"
    }

    public static func dueLabel(_ date: Date, now: Date, calendar: Calendar = .current) -> String {
        if date <= now {
            if calendar.isDate(date, inSameDayAs: now) { return "Due, \(formatClock(date))" }
            let day = DateFormatter()
            day.locale = Locale(identifier: "en_GB")
            day.dateFormat = "EEE d MMM"
            return "Due, \(day.string(from: date))"
        }
        if calendar.isDate(date, inSameDayAs: now) { return formatClock(date) }
        let tomorrow = calendar.date(byAdding: .day, value: 1, to: now) ?? now
        if calendar.isDate(date, inSameDayAs: tomorrow) { return "Tomorrow, \(formatClock(date))" }
        let weekday = DateFormatter()
        weekday.locale = Locale(identifier: "en_GB")
        weekday.dateFormat = "EEEE"
        return "\(weekday.string(from: date)), \(formatClock(date))"
    }

    public static func resolve(_ now: Date, _ when: When, calendar: Calendar = .current) -> ResolvedWhen {
        switch when {
        case let .relative(minutes):
            if minutes < 1 || minutes > 7 * 24 * 60 {
                return .ask("I hold reminders up to a week out. Try a closer time.")
            }
            return .due(now.addingTimeInterval(TimeInterval(minutes * 60)))
        case .tonight:
            let due = at(now, hour: 20, minute: 0, dayOffset: 0, calendar: calendar)
            if due <= now { return .ask("It's already past eight. Name a time, like at 10.") }
            return .due(due)
        case .tomorrowDefault:
            return .due(at(now, hour: 9, minute: 0, dayOffset: 1, calendar: calendar))
        case let .clock(hour, minute, ampm, tomorrow):
            if hour < 1 || hour > 12 || minute < 0 || minute > 59 {
                return .ask("Use a time like 3 pm, or 8:15 am.")
            }
            return .due(clockTime(now, hour: hour, minute: minute, ampm: ampm, tomorrow: tomorrow, calendar: calendar))
        }
    }

    private static func clockTime(
        _ now: Date,
        hour: Int,
        minute: Int,
        ampm: String?,
        tomorrow: Bool,
        calendar: Calendar
    ) -> Date {
        if ampm == nil && (8...11).contains(hour) {
            if tomorrow { return at(now, hour: hour, minute: minute, dayOffset: 1, calendar: calendar) }
            let morning = at(now, hour: hour, minute: minute, dayOffset: 0, calendar: calendar)
            if morning > now { return morning }
            let evening = at(now, hour: hour + 12, minute: minute, dayOffset: 0, calendar: calendar)
            if evening > now { return evening }
            return at(now, hour: hour, minute: minute, dayOffset: 1, calendar: calendar)
        }
        let hour24: Int
        if ampm == "am" { hour24 = hour == 12 ? 0 : hour }
        else if ampm == "pm" { hour24 = hour == 12 ? 12 : hour + 12 }
        else if hour == 12 { hour24 = 12 }
        else { hour24 = hour + 12 }
        let due = at(now, hour: hour24, minute: minute, dayOffset: tomorrow ? 1 : 0, calendar: calendar)
        if !tomorrow && due <= now {
            return at(now, hour: hour24, minute: minute, dayOffset: 1, calendar: calendar)
        }
        return due
    }

    private static func at(_ now: Date, hour: Int, minute: Int, dayOffset: Int, calendar: Calendar) -> Date {
        var parts = calendar.dateComponents([.year, .month, .day], from: now)
        let base = calendar.date(from: parts) ?? now
        let day = calendar.date(byAdding: .day, value: dayOffset, to: base) ?? base
        parts = calendar.dateComponents([.year, .month, .day], from: day)
        parts.hour = hour
        parts.minute = minute
        parts.second = 0
        return calendar.date(from: parts) ?? day
    }
}
