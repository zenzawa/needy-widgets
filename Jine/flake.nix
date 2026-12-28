{
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    astal = { url = "github:aylur/astal"; inputs.nixpkgs.follows = "nixpkgs"; };
    ags = {
      url = "github:aylur/ags";
      inputs.nixpkgs.follows = "nixpkgs";
      inputs.astal.follows = "astal";
    };
  };

  outputs = { self, nixpkgs, astal, ags }:
    let
      each = nixpkgs.lib.genAttrs [ "x86_64-linux" "aarch64-linux" ];
      deps = system: with nixpkgs.legacyPackages.${system}; [
        gjs glib gtk4 libsoup_3 glib-networking
        astal.packages.${system}.astal4
        astal.packages.${system}.io
      ];
    in {
      packages = each (system: let
        pkgs = nixpkgs.legacyPackages.${system};
        desktopItem = pkgs.writeText "io.Astal.jine.desktop" ''
          [Desktop Entry]
          Name=JINE
          Exec=jine
          Icon=io.Astal.jine
          Type=Application
          Categories=Network;Chat;
        '';
      in {
        default = pkgs.stdenv.mkDerivation {
          pname = "jine";
          version = "0.1.0";
          src = ./.;
          nativeBuildInputs = with pkgs; [
            wrapGAppsHook4 gobject-introspection ags.packages.${system}.default
          ];
          buildInputs = deps system;
          installPhase = ''
            runHook preInstall
            mkdir -p $out/bin $out/share
            cp -r assets $out/share/
            install -Dm644 assets/icon.png $out/share/icons/hicolor/256x256/apps/io.Astal.jine.png
            install -Dm644 ${desktopItem} $out/share/applications/io.Astal.jine.desktop
            ags bundle app.ts $out/bin/jine -d "SRC='$out/share'" -d "ESBUILD='${pkgs.esbuild}/bin/esbuild'"
            runHook postInstall
          '';
          meta.mainProgram = "jine";
        };
      });
      devShells = each (system: {
        default = nixpkgs.legacyPackages.${system}.mkShell {
          buildInputs = deps system ++ [ ags.packages.${system}.default ];
        };
      });
    };
}
