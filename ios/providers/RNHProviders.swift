import CryptoKit
import Foundation

private enum ProviderError: Error { case invalidRequest, unsupported }
private func secretBytes(_ key: SymmetricKey) -> Data { key.withUnsafeBytes { Data($0) } }
private func sharedBytes(_ secret: SharedSecret) -> Data { secret.withUnsafeBytes { Data($0) } }

// Dispatch takes owned native buffers; the Objective-C bridge handles transport and queues.
private final class PreparedAES: NSObject {
    let key: SymmetricKey
    init(_ data: Data) { key = SymmetricKey(data: data) }
}
private func perform(_ op: String, _ profile: String, _ values: [Data], _ prepared: PreparedAES?) throws -> [Data] {
    func requireCount(_ count: Int) throws {
        guard values.count == count else { throw ProviderError.invalidRequest }
    }
    switch op {
    case "encrypt", "decrypt":
        try requireCount(4)
        let key = prepared?.key ?? SymmetricKey(data: values[0]), iv = values[1], input = values[2], aad = values[3]
        let open = op == "decrypt"
        guard iv.count == 12, !open || input.count >= 16 else { throw ProviderError.invalidRequest }
        switch profile {
        case "AES-128-GCM", "AES-256-GCM":
            guard key.bitCount == (profile == "AES-128-GCM" ? 128 : 256) else { throw ProviderError.invalidRequest }
            let nonce = try AES.GCM.Nonce(data: iv)
            if open {
                let box = try AES.GCM.SealedBox(nonce: nonce, ciphertext: input.dropLast(16), tag: input.suffix(16))
                return [try AES.GCM.open(box, using: key, authenticating: aad)]
            }
            let box = try AES.GCM.seal(input, using: key, nonce: nonce, authenticating: aad)
            return [box.ciphertext + box.tag]
        case "ChaCha20-Poly1305":
            guard key.bitCount == 256 else { throw ProviderError.invalidRequest }
            let nonce = try ChaChaPoly.Nonce(data: iv)
            if open {
                let box = try ChaChaPoly.SealedBox(nonce: nonce, ciphertext: input.dropLast(16), tag: input.suffix(16))
                return [try ChaChaPoly.open(box, using: key, authenticating: aad)]
            }
            let box = try ChaChaPoly.seal(input, using: key, nonce: nonce, authenticating: aad)
            return [box.ciphertext + box.tag]
        default: throw ProviderError.unsupported
        }
    case "wrap", "unwrap":
        guard profile == "AES-KW" else { throw ProviderError.unsupported }
        try requireCount(2)
        let kek = SymmetricKey(data: values[0])
        if op == "wrap" { return [try AES.KeyWrap.wrap(SymmetricKey(data: values[1]), using: kek)] }
        return [secretBytes(try AES.KeyWrap.unwrap(values[1], using: kek))]
    case "rsaGenerate", "rsaPublic": return try rsaOperation(op, values)
    case "rsaPrivate": throw ProviderError.unsupported
    case "hpkeSeal", "hpkeOpen":
        try requireCount(4)
        if #available(iOS 17.0, macOS 14.0, *) { return [try hpke(op, profile, values)] }
        throw ProviderError.unsupported
    case "encapsulate":
        try requireCount(1)
        #if compiler(>=6.2)
        if #available(iOS 26.0, macOS 26.0, *), profile == "ML-KEM-768" {
            let result = try MLKEM768.PublicKey(rawRepresentation: values[0]).encapsulate()
            return [result.encapsulated, secretBytes(result.sharedSecret)]
        }
        #endif
        throw ProviderError.unsupported
    case "verify" where profile == "ML-DSA-65":
        try requireCount(4)
        #if compiler(>=6.2)
        if #available(iOS 26.0, macOS 26.0, *) {
            let key = try MLDSA65.PublicKey(rawRepresentation: values[0])
            let ok = key.isValidSignature(values[2], for: values[1], context: values[3])
            return [Data([ok ? 1 : 0])]
        }
        #endif
        throw ProviderError.unsupported
    default:
        return try curveOperation(op, profile, values)
    }
}

@_cdecl("rnh_crypto_call")
public func cryptoCall(_ raw: UnsafeRawPointer) -> UnsafeMutableRawPointer {
    let request = Unmanaged<NSDictionary>.fromOpaque(raw).takeUnretainedValue()
    let response: NSDictionary
    do {
        guard let op = request["operation"] as? String, let profile = request["profile"] as? String,
              let values = request["values"] as? [Data] else { throw ProviderError.invalidRequest }
        if op == "prepareAES" {
            guard values.count == 1, (profile == "AES-128-GCM" && values[0].count == 16) ||
                  (profile == "AES-256-GCM" && values[0].count == 32) else { throw ProviderError.invalidRequest }
            response = ["handle": PreparedAES(values[0])]
        } else {
            response = ["values": try perform(op, profile, values, request["handle"] as? PreparedAES)]
        }
    } catch ProviderError.unsupported { response = ["unsupported": true] }
    catch { response = ["error": "Invalid input or cryptographic operation failed"] }
    return Unmanaged.passRetained(response).toOpaque()
}

private func curveOperation(_ op: String, _ profile: String, _ v: [Data]) throws -> [Data] {
    // Check arity here as native methods can also be called directly.
    let counts = ["generate": 0, "public": 1, "agree": 2, "sign": 2, "verify": 3]
    guard let count = counts[op] else { throw ProviderError.unsupported }
    guard v.count == count else { throw ProviderError.invalidRequest }
    switch profile {
    case "P256":
        typealias Key = P256.Signing.PrivateKey
        switch op {
        case "generate":
            let key = Key()
            return [key.publicKey.x963Representation, key.rawRepresentation]
        case "public": return [try Key(rawRepresentation: v[0]).publicKey.x963Representation]
        case "sign": return [try Key(rawRepresentation: v[0]).signature(for: v[1]).rawRepresentation]
        case "verify":
            guard let key = try? P256.Signing.PublicKey(x963Representation: v[0]),
                  let sig = try? P256.Signing.ECDSASignature(rawRepresentation: v[2]) else { return [Data([0])] }
            return [Data([key.isValidSignature(sig, for: v[1]) ? 1 : 0])]
        case "agree":
            let key = try P256.KeyAgreement.PrivateKey(rawRepresentation: v[0])
            let peer = try P256.KeyAgreement.PublicKey(x963Representation: v[1])
            return [sharedBytes(try key.sharedSecretFromKeyAgreement(with: peer))]
        default: throw ProviderError.unsupported
        }
    case "P384":
        typealias Key = P384.Signing.PrivateKey
        switch op {
        case "generate":
            let key = Key()
            return [key.publicKey.x963Representation, key.rawRepresentation]
        case "public": return [try Key(rawRepresentation: v[0]).publicKey.x963Representation]
        case "sign": return [try Key(rawRepresentation: v[0]).signature(for: v[1]).rawRepresentation]
        case "verify":
            guard let key = try? P384.Signing.PublicKey(x963Representation: v[0]),
                  let sig = try? P384.Signing.ECDSASignature(rawRepresentation: v[2]) else { return [Data([0])] }
            return [Data([key.isValidSignature(sig, for: v[1]) ? 1 : 0])]
        case "agree":
            let key = try P384.KeyAgreement.PrivateKey(rawRepresentation: v[0])
            let peer = try P384.KeyAgreement.PublicKey(x963Representation: v[1])
            return [sharedBytes(try key.sharedSecretFromKeyAgreement(with: peer))]
        default: throw ProviderError.unsupported
        }
    case "P521":
        typealias Key = P521.Signing.PrivateKey
        switch op {
        case "generate":
            let key = Key()
            return [key.publicKey.x963Representation, key.rawRepresentation]
        case "public": return [try Key(rawRepresentation: v[0]).publicKey.x963Representation]
        case "sign": return [try Key(rawRepresentation: v[0]).signature(for: v[1]).rawRepresentation]
        case "verify":
            guard let key = try? P521.Signing.PublicKey(x963Representation: v[0]),
                  let sig = try? P521.Signing.ECDSASignature(rawRepresentation: v[2]) else { return [Data([0])] }
            return [Data([key.isValidSignature(sig, for: v[1]) ? 1 : 0])]
        case "agree":
            let key = try P521.KeyAgreement.PrivateKey(rawRepresentation: v[0])
            let peer = try P521.KeyAgreement.PublicKey(x963Representation: v[1])
            return [sharedBytes(try key.sharedSecretFromKeyAgreement(with: peer))]
        default: throw ProviderError.unsupported
        }

    case "Ed25519":
        typealias Key = Curve25519.Signing.PrivateKey
        switch op {
        case "generate":
            let key = Key()
            return [key.publicKey.rawRepresentation, key.rawRepresentation]
        case "public": return [try Key(rawRepresentation: v[0]).publicKey.rawRepresentation]
        case "sign": return [try Key(rawRepresentation: v[0]).signature(for: v[1])]
        default: throw ProviderError.unsupported
        }
    case "X25519":
        typealias Key = Curve25519.KeyAgreement.PrivateKey
        switch op {
        case "generate":
            let key = Key()
            return [key.publicKey.rawRepresentation, key.rawRepresentation]
        case "public": return [try Key(rawRepresentation: v[0]).publicKey.rawRepresentation]
        case "agree":
            let peer = try Curve25519.KeyAgreement.PublicKey(rawRepresentation: v[1])
            let secret = sharedBytes(try Key(rawRepresentation: v[0]).sharedSecretFromKeyAgreement(with: peer))
            guard secret.contains(where: { $0 != 0 }) else { throw ProviderError.invalidRequest }
            return [secret]
        default: throw ProviderError.unsupported
        }
    default: throw ProviderError.unsupported
    }
}

@available(iOS 17.0, macOS 14.0, *)
private func hpke(_ op: String, _ profile: String, _ v: [Data]) throws -> Data {
    let p256 = profile == "P-256-HKDF-SHA256-AES-128-GCM"
    let chacha = profile == "X25519-HKDF-SHA256-ChaCha20Poly1305"
    guard p256 || chacha || profile == "X25519-HKDF-SHA256-AES-128-GCM" else { throw ProviderError.unsupported }
    let suite = HPKE.Ciphersuite(kem: p256 ? .P256_HKDF_SHA256 : .Curve25519_HKDF_SHA256,
                                 kdf: .HKDF_SHA256, aead: chacha ? .chaChaPoly : .AES_GCM_128)
    let key = v[0], data = v[1], info = v[2], aad = v[3]
    if op == "hpkeSeal" {
        var sender: HPKE.Sender
        if p256 {
            sender = try HPKE.Sender(recipientKey: P256.KeyAgreement.PublicKey(x963Representation: key), ciphersuite: suite, info: info)
        } else {
            sender = try HPKE.Sender(recipientKey: Curve25519.KeyAgreement.PublicKey(rawRepresentation: key), ciphersuite: suite, info: info)
        }
        let enc = sender.encapsulatedKey
        return enc + (try sender.seal(data, authenticating: aad))
    }
    let width = p256 ? 65 : 32
    guard data.count >= width+16 else { throw ProviderError.invalidRequest }
    let enc = Data(data.prefix(width))
    var recipient: HPKE.Recipient
    if p256 {
        recipient = try HPKE.Recipient(privateKey: P256.KeyAgreement.PrivateKey(rawRepresentation: key), ciphersuite: suite, info: info, encapsulatedKey: enc)
    } else {
        recipient = try HPKE.Recipient(privateKey: Curve25519.KeyAgreement.PrivateKey(rawRepresentation: key), ciphersuite: suite, info: info, encapsulatedKey: enc)
    }
    return try recipient.open(data.dropFirst(width), authenticating: aad)
}
