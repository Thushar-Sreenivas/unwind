import CoreAudio
import CoreGraphics
import Foundation

// MARK: - Mic

func isMicActive() -> Bool {
    var address = AudioObjectPropertyAddress(
        mSelector: kAudioHardwarePropertyDevices,
        mScope: kAudioObjectPropertyScopeGlobal,
        mElement: kAudioObjectPropertyElementMain)
    var dataSize: UInt32 = 0
    guard AudioObjectGetPropertyDataSize(
        AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &dataSize) == noErr
    else { return false }

    let count = Int(dataSize) / MemoryLayout<AudioObjectID>.size
    var deviceIds = [AudioObjectID](repeating: 0, count: count)
    guard AudioObjectGetPropertyData(
        AudioObjectID(kAudioObjectSystemObject), &address, 0, nil, &dataSize, &deviceIds) == noErr
    else { return false }

    for id in deviceIds {
        // Only consider devices with input streams.
        var streamsAddress = AudioObjectPropertyAddress(
            mSelector: kAudioDevicePropertyStreams,
            mScope: kAudioDevicePropertyScopeInput,
            mElement: kAudioObjectPropertyElementMain)
        var streamsSize: UInt32 = 0
        AudioObjectGetPropertyDataSize(id, &streamsAddress, 0, nil, &streamsSize)
        if streamsSize == 0 { continue }

        var runningAddress = AudioObjectPropertyAddress(
            mSelector: kAudioDevicePropertyDeviceIsRunningSomewhere,
            mScope: kAudioObjectPropertyScopeGlobal,
            mElement: kAudioObjectPropertyElementMain)
        var running: UInt32 = 0
        var runningSize = UInt32(MemoryLayout<UInt32>.size)
        if AudioObjectGetPropertyData(id, &runningAddress, 0, nil, &runningSize, &running) == noErr,
            running != 0 {
            return true
        }
    }
    return false
}

// MARK: - Fullscreen

func activeDisplayBounds() -> [CGRect] {
    var displayCount: UInt32 = 0
    CGGetActiveDisplayList(0, nil, &displayCount)
    var displays = [CGDirectDisplayID](repeating: 0, count: Int(displayCount))
    CGGetActiveDisplayList(displayCount, &displays, &displayCount)
    return displays.map { CGDisplayBounds($0) }
}

func fullscreenAppName() -> String? {
    guard let windowList = CGWindowListCopyWindowInfo(
        [.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]]
    else { return nil }

    let displays = activeDisplayBounds()
    let ownPid = ProcessInfo.processInfo.processIdentifier

    for window in windowList {
        guard let layer = window[kCGWindowLayer as String] as? Int, layer == 0,
            let pid = window[kCGWindowOwnerPID as String] as? Int32, pid != ownPid,
            let boundsDict = window[kCGWindowBounds as String] as? [String: CGFloat],
            let x = boundsDict["X"], let y = boundsDict["Y"],
            let w = boundsDict["Width"], let h = boundsDict["Height"]
        else { continue }

        let owner = (window[kCGWindowOwnerName as String] as? String) ?? "unknown"
        if owner == "Unwind" || owner == "Electron" || owner == "Dock" { continue }

        let rect = CGRect(x: x, y: y, width: w, height: h)
        // A layer-0 window exactly covering a display means a fullscreen space
        // (normal windows never cover the menu bar).
        for display in displays where rect == display {
            return owner
        }
    }

    return nil
}

// MARK: - Screen capture / sharing (best-effort SPI)

typealias WatcherFunc = @convention(c) () -> Bool

func isDisplayCaptured() -> Bool {
    guard let handle = dlopen(nil, RTLD_NOW),
        let sym = dlsym(handle, "CGSIsScreenWatcherPresent")
    else { return false }
    let fn = unsafeBitCast(sym, to: WatcherFunc.self)
    return fn()
}

// MARK: - Output loop

func sampleLine() -> String {
    let mic = isMicActive() ? "true" : "false"
    let captured = isDisplayCaptured() ? "true" : "false"
    let fullscreen: String
    if let name = fullscreenAppName() {
        let escaped = name.replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "\"", with: "\\\"")
        fullscreen = "\"\(escaped)\""
    } else {
        fullscreen = "null"
    }
    return "{\"micActive\":\(mic),\"fullscreenApp\":\(fullscreen),\"displayCaptured\":\(captured)}"
}

setbuf(stdout, nil)

if CommandLine.arguments.contains("--once") {
    print(sampleLine())
    exit(0)
}

while true {
    print(sampleLine())
    Thread.sleep(forTimeInterval: 2.0)
}
