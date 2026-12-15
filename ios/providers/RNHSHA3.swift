import CryptoKit
import Foundation

@objc private protocol RNHHashUpdates {
    func absorb(_ bytes: NSData)
    func result() -> NSData
}
private final class Incremental<H: HashFunction>: NSObject, RNHHashUpdates {
    private var state = H()
    func absorb(_ bytes: NSData) {
        state.update(bufferPointer: UnsafeRawBufferPointer(start: bytes.bytes, count: bytes.length))
    }
    func result() -> NSData { Data(state.finalize()) as NSData }
}

@_cdecl("rnh_sha3_create")
public func sha3Create(_ name: UnsafePointer<CChar>) -> UnsafeMutableRawPointer? {
    #if compiler(>=6.2)
    if #available(iOS 26.0, macOS 26.0, *) {
        let ctx: NSObject
        switch String(cString: name) {
        case "SHA3-256": ctx = Incremental<SHA3_256>()
        case "SHA3-384": ctx = Incremental<SHA3_384>()
        case "SHA3-512": ctx = Incremental<SHA3_512>()
        default: return nil
        }
        return Unmanaged.passRetained(ctx).toOpaque()
    }
    #endif
    return nil
}
