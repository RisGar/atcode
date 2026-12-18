{
  description = "Coding time tracker that publishes data to an ATproto PDS";

  outputs =
    { self, nixpkgs, ... }:
    let
      forAllSystems =
        f:
        nixpkgs.lib.genAttrs nixpkgs.lib.systems.flakeExposed (
          system: f (nixpkgs.legacyPackages.${system})
        );
    in
    {
      packages = forAllSystems (pkgs: {
        default = pkgs.rustPlatform.buildRustPackage (finalAttrs: {
          pname = "atcode";
          version = "0.1.0";

          src = ./.;

          cargoHash = "sha256-esGICTF10uCsRQqAc6tm4gkg9/3H8phDpkgNB+XrO+4=";

          meta = {
            description = "Coding time tracker that publishes data to an ATproto PDS";
            homepage = "https://tangled.org/did:plc:7skyopptekm4xj35paq3yaso";
            license = pkgs.lib.licenses.eupl12;
          };
        });
      });

      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShellNoCC {
          packages = with pkgs; [
            cargo
            rustc
          ];
        };
      });
    };

  inputs = {
    nixpkgs.url = "https://channels.nixos.org/nixos-unstable/nixexprs.tar.zst";
  };
}
