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
        default = null;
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
