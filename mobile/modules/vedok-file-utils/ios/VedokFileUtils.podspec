require 'json'

Pod::Spec.new do |s|
  s.name           = 'VedokFileUtils'
  s.version        = '1.0.0'
  s.summary        = 'Buffered streaming SHA-256 and iOS backup exclusion helpers for Vedok.'
  s.description    = 'Local Expo Module providing 1 MB chunked SHA-256 file hashing and NSURLIsExcludedFromBackupKey.'
  s.author         = 'Vedok Offline AI'
  s.homepage       = 'https://vedok.app'
  s.platforms      = { :ios => '16.4' }
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = '**/*.{h,m,mm,swift,hpp,cpp}'
end
