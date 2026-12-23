{
  buildNpmPackage,
  nodejs_24,
  importNpmLock,
  ...
}:
buildNpmPackage {
  pname = "atproto-web";
  version = "0.1.0";
  src = ./.;

  nodejs = nodejs_24;

  npmDeps = importNpmLock { npmRoot = ./.; };

  inherit (importNpmLock) npmConfigHook;

  dontNpmInstall = true;
  npmBuildScript = "build";

  installPhase = ''
    runHook preInstall
    mkdir -p "$out"
    cp -r dist/. "$out"/
    runHook postInstall
  '';
}
