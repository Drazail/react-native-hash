import Foundation
import Security

private enum RSAError: Error { case invalid }
private func field(_ tag: UInt8, _ payload: Data) -> Data {
    let n = payload.count
    let header: [UInt8]
    if n < 128 { header = [tag, UInt8(n)] }
    else if n < 256 { header = [tag, 0x81, UInt8(n)] }
    else { header = [tag, 0x82, UInt8(n >> 8), UInt8(truncatingIfNeeded: n)] }
    return Data(header) + payload
}
// Parse only the PKCS#1 representation emitted by SecKey for a freshly generated key.
private func generatedComponents(_ der: Data) throws -> [Data] {
    var i = 0
    func length(_ tag: UInt8) throws -> Int {
        guard i+2 <= der.count, der[i] == tag else { throw RSAError.invalid }
        let first = Int(der[i+1]); i += 2
        if first < 128 { return first }
        let count = first & 127
        guard (1...2).contains(count), i+count <= der.count else { throw RSAError.invalid }
        var n = 0
        for _ in 0..<count { n = 256*n + Int(der[i]); i += 1 }
        return n
    }
    let sequenceLength = try length(0x30)
    guard sequenceLength == der.count-i else { throw RSAError.invalid }
    var parts = [Data]()
    while i < der.count {
        let size = try length(2)
        guard size > 0, i+size <= der.count else { throw RSAError.invalid }
        let start = size > 1 && der[i] == 0 ? i+1 : i
        parts.append(Data(der[start..<i+size]))
        i += size
    }
    guard parts.count == 9, parts[0] == Data([0]), parts[2] == Data([1,0,1]) else { throw RSAError.invalid }
    return [parts[1]] + Array(parts[3...8])
}
func rsaOperation(_ op: String, _ v: [Data]) throws -> [Data] {
    if op == "rsaGenerate" {
        guard v.count == 1, v[0].count == 2 else { throw RSAError.invalid }
        let bits = Int(v[0][0])*256 + Int(v[0][1])
        guard [2048,3072,4096].contains(bits) else { throw RSAError.invalid }
        let attrs = [kSecAttrKeyType as String:kSecAttrKeyTypeRSA, kSecAttrKeySizeInBits as String:bits] as CFDictionary
        guard let key = SecKeyCreateRandomKey(attrs,nil), let der = SecKeyCopyExternalRepresentation(key,nil) else { throw RSAError.invalid }
        return try generatedComponents(der as Data)
    }
    guard op == "rsaPublic", v.count == 2, [256,384,512].contains(v[0].count), v[1].count == v[0].count,
          v[1].lexicographicallyPrecedes(v[0]) else { throw RSAError.invalid }
    let modulus = field(2,Data([0]) + v[0])
    let der = field(0x30,modulus + field(2,Data([1,0,1])))
    let attrs = [kSecAttrKeyType as String:kSecAttrKeyTypeRSA, kSecAttrKeyClass as String:kSecAttrKeyClassPublic] as CFDictionary
    guard let key = SecKeyCreateWithData(der as CFData,attrs,nil),
          let output = SecKeyCreateEncryptedData(key,.rsaEncryptionRaw,v[1] as CFData,nil) else { throw RSAError.invalid }
    return [output as Data]
}
