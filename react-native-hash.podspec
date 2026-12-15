require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "react-native-hash"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.description  = <<-DESC
                  react-native-hash
                   DESC
  s.homepage     = "https://github.com/Drazail/react-native-hash"
  s.license      = { :type => package["license"], :file => "LICENSE" }
  # s.license    = { :type => "MIT", :file => "FILE_LICENSE" }
  s.authors      = { "Drazail" => "yourname@email.com" }
  s.platforms    = { :ios => "15.1" }
  s.source       = { :git => "https://github.com/Drazail/react-native-hash.git", :tag => "#{s.version}" }

  s.source_files = "ios/**/*.{h,m,c,swift}"
  s.public_header_files = "ios/RnHash.h"
  s.requires_arc = true
  s.frameworks = "Security"

  s.dependency "React-Core"
  # ...
  # s.dependency "..."
end

