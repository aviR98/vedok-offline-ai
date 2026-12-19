import CryptoKit
import ExpoModulesCore
import Foundation

private let streamChunkSize = 1_048_576 // 1 MiB

internal enum VedokFileUtilsError: LocalizedError {
  case invalidUri(String)
  case fileNotFound(String)

  var errorDescription: String? {
    switch self {
    case .invalidUri(let uri):
      return "Invalid local file URI: \(uri)"
    case .fileNotFound(let path):
      return "File not found at path: \(path)"
    }
  }
}

private func resolveLocalURL(_ rawUri: String) throws -> URL {
  if rawUri.hasPrefix("file://") {
    guard let url = URL(string: rawUri), url.isFileURL else {
      throw VedokFileUtilsError.invalidUri(rawUri)
    }
    return url
  }
  if rawUri.contains("://") {
    throw VedokFileUtilsError.invalidUri(rawUri)
  }
  return URL(fileURLWithPath: rawUri)
}

public class VedokFileUtilsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VedokFileUtils")

    AsyncFunction("sha256File") { (rawUri: String) -> String in
      let url = try resolveLocalURL(rawUri)
      let path = url.path
      guard FileManager.default.fileExists(atPath: path) else {
        throw VedokFileUtilsError.fileNotFound(path)
      }

      let handle = try FileHandle(forReadingFrom: url)
      defer {
        try? handle.close()
      }

      var hasher = SHA256()
      while true {
        let data = try autoreleasepool { () -> Data in
          return try handle.read(upToCount: streamChunkSize) ?? Data()
        }
        if data.isEmpty {
          break
        }
        hasher.update(data: data)
      }

      let digest = hasher.finalize()
      return digest.map { String(format: "%02x", $0) }.joined()
    }

    AsyncFunction("setExcludedFromBackup") { (rawUri: String) -> Bool in
      var url = try resolveLocalURL(rawUri)
      guard FileManager.default.fileExists(atPath: url.path) else {
        throw VedokFileUtilsError.fileNotFound(url.path)
      }

      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try url.setResourceValues(values)
      return true
    }
  }
}
