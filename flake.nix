{
  description = "Needy Streamer Overload inspired widgets";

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
      forAll = nixpkgs.lib.genAttrs systems;

      # Task Manager keeps its own build recipe; reuse it with these inputs
      taskManager = (import (./. + "/Task Manager/flake.nix")).outputs {
        inherit self nixpkgs ags astal;
      };
      # same for Jine
      jine = (import ./Jine/flake.nix).outputs {
        inherit self nixpkgs ags astal;
      };
    in
    {
      packages = forAll (system:
        let
          pkgs = nixpkgs.legacyPackages.${system};

          # name: command; id: instanceName in app.ts; icon: png inside src
          mkWidget = { name, id, title, src, icon }:
            pkgs.stdenv.mkDerivation {
              pname = name;
              version = "0.1.0";
              inherit src;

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
                pkgs.libadwaita
                pkgs.libsoup_3
                ags.packages.${system}.io
                ags.packages.${system}.astal4
              ];

              desktopItems = [
                (pkgs.makeDesktopItem {
                  name = "io.Astal.${id}";
                  desktopName = title;
                  exec = name;
                  icon = "io.Astal.${id}";
                  categories = [ "Utility" ];
                })
              ];

              installPhase = ''
                runHook preInstall

                mkdir -p $out/bin $out/share/${name} $out/share/icons/hicolor/256x256/apps
                cp -r assets $out/share/${name}/
                magick ${icon} -filter point -resize 256x256 \
                  -background none -gravity center -extent 256x256 \
                  $out/share/icons/hicolor/256x256/apps/io.Astal.${id}.png

                ags bundle app.ts $out/bin/${name} -d "SRC='$out/share/${name}'"

                runHook postInstall
              '';

              # the widgets load "assets/..." relative to the working directory,
              # and play sounds with paplay
              preFixup = ''
                gappsWrapperArgs+=(
                  --chdir $out/share/${name}
                  --prefix PATH : ${pkgs.lib.makeBinPath [ pkgs.pulseaudio ]}
                )
              '';

              meta.mainProgram = name;
            };

          widgets = {
            ame = mkWidget {
              name = "ame";
              id = "Ame";
              title = "webcam";
              src = ./Ame;
              icon = "assets/animations/ame/happy/0.png";
            };
            depaz = mkWidget {
              name = "depaz";
              id = "Depaz";
              title = "Depaz";
              src = ./Depaz;
              icon = "assets/icon_window_daypass_none.png";
            };
            sns = mkWidget {
              name = "sns";
              id = "SNS";
              title = "SNS";
              src = ./SNS;
              icon = "assets/Tweets/0.png";
            };
            task-manager = taskManager.packages.${system}.default;
            jine = jine.packages.${system}.default;
          };
        in
        widgets // {
          default = pkgs.symlinkJoin {
            name = "needy-widgets";
            paths = builtins.attrValues widgets;
          };
        });
    };
}
