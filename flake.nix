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

          cargoLock = {
            lockFile = ./Cargo.lock;
          };

          # nixpkgs' cargo setup hook points libsqlite3-sys at the system sqlite via pkg-config
          nativeBuildInputs = [ pkgs.pkg-config ];

          buildInputs = [ pkgs.sqlite ];

          meta = {
            description = "Coding time tracker that publishes data to an ATproto PDS";
            homepage = "https://tangled.org/did:plc:7skyopptekm4xj35paq3yaso";
            license = pkgs.lib.licenses.eupl12;
          };
        });
        nvimPlugin = pkgs.callPackage ./plugins/nvim { };
        web = pkgs.callPackage ./web { };
      });

      devShells = forAllSystems (pkgs: {
        default = pkgs.mkShell {
          packages = with pkgs; [
            cargo
            pkg-config
            rustc
            rustfmt
            rust-analyzer
            sqlite
            nodejs_24
            wrangler
          ];
          nativeBuildInputs = [ pkgs.importNpmLock.hooks.linkNodeModulesHook ];

          npmRoot = "./web";
          npmDeps = pkgs.importNpmLock.buildNodeModules {
            npmRoot = ./web;
            nodejs = pkgs.nodejs_24;
          };
        };
      });
    };

  inputs = {
    nixpkgs.url = "https://channels.nixos.org/nixos-unstable/nixexprs.tar.zst";
  };
}
