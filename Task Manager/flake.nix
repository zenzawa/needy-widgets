{
  description = "PC Status: a pixel-art CPU, RAM and temperature viewer built with AGS";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs?ref=nixos-unstable";
    astal = {
      url = "github:aylur/astal";
      inputs.nixpkgs.follows = "nixpkgs";
    };
    ags = {
      url = "github:aylur/ags";
      inputs.nixpkgs.follows = "nixpkgs";
      inputs.astal.follows = "astal";
    };
  };

  outputs = { self, nixpkgs, ags, astal }:
    let
      systems = [ "x86_64-linux" "aarch64-linux" ];
      forAll = f: nixpkgs.lib.genAttrs systems (system: f system nixpkgs.legacyPackages.${system});
    in
    {
      packages = forAll (system: pkgs:
        {
          default = pkgs.stdenv.mkDerivation {
            pname = "pc-status";
            version = "0.1.0";
            src = builtins.path { path = ./.; name = "pc-status-src"; };

            nativeBuildInputs = with pkgs; [
              wrapGAppsHook4
              gobject-introspection
              copyDesktopItems
              imagemagick
              ags.packages.${system}.default
            ];

            buildInputs = [
              pkgs.glib
              pkgs.gjs
              astal.packages.${system}.io
              astal.packages.${system}.astal4
            ];

            desktopItems = [
              (pkgs.makeDesktopItem {
                name = "io.Astal.pc-status";
                desktopName = "Task Manager";
                comment = "CPU, RAM and temperature viewer";
                exec = "pc-status";
                icon = "io.Astal.pc-status";
                categories = [ "System" "Monitor" ];
              })
            ];

            installPhase = ''
              runHook preInstall

              mkdir -p $out/bin $out/share/pc-status/icons $out/share/icons/hicolor/256x256/apps

              # nearest-neighbour scaling keeps the pixel art sharp
              for f in icons/icon_status_*.png; do
                magick "$f" -filter point -resize 800% "$out/share/pc-status/$f"
              done
              magick icons/icon_taskbar_taskmanager.png -filter point -resize 256x256 \
                -background none -gravity center -extent 256x256 \
                $out/share/icons/hicolor/256x256/apps/io.Astal.pc-status.png

              ags bundle app.tsx $out/bin/pc-status -d "DATADIR='$out/share/pc-status'"

              runHook postInstall
            '';

            meta.mainProgram = "pc-status";
          };
        });
    };
}
