// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "RNHash",
    platforms: [.iOS("15.1")],
    products: [.library(name: "RNHash", targets: ["RNHash"])],
    dependencies: [
        // React Native loads this manifest from build/generated/autolinking/libs/RNHash.
        .package(name: "ReactNative", path: "../../../../xcframeworks"),
    ],
    targets: [
        .target(
            name: "RNHash",
            dependencies: [
                .product(name: "ReactHeaders", package: "ReactNative"),
                .product(name: "ReactNativeHeaders", package: "ReactNative"),
                .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
            ],
            path: "ios",
            exclude: ["engine/LICENSE", "engine/checksums.json", "engine/SOURCE"],
            sources: ["RnHash.m", "RNHDigest.m", "engine/react_hash.c"],
            publicHeadersPath: ".",
            linkerSettings: [.linkedFramework("Security")]
        ),
    ]
)
