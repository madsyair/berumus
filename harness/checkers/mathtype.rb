# Reads the MathType objects in a folder with the gem mathtype_to_mathml; one JSON string of MathML in every line.
require "json"
$LOADED_FEATURES << "pry.rb"     # the gem asks for this debugger but does not need it
module Kernel; alias plain_require require; def require(name) = name == "pry" ? false : plain_require(name); end
require "mathtype_to_mathml"
$stdout.sync = true
Dir[File.join(ARGV[0], "*.bin")].sort.each do |name|
  begin
    puts JSON.generate(MathTypeToMathML::Converter.new(name).convert)
  rescue StandardError, SystemStackError => e
    puts JSON.generate("!" + e.class.to_s + " " + e.message[0, 200])
  end
end
