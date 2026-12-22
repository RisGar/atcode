{ lib, vimUtils, ... }:

vimUtils.buildVimPlugin {
  pname = "atcode.nvim";
  version = "0.1.0";
  src = ./.;

  # runtime deps
  # dependencies = with vimPlugins; [ ];

  # cli deps
  # propagatedBuildInputs = [ ];

  meta = {
    description = "Simple lua plugin which sends heartbeats to atcode";
    homepage = "https://tangled.org/did:plc:b7yw7qygewp5nvakcpb6jygn";
    license = lib.licenses.eupl12;
  };
}
