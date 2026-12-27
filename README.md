# Installation

Install ags for your distro - https://aylur.github.io/ags/guide/install.html

clone the repository

```
git clone https://github.com/zenzawa/needy-widgets.git
```

cd into the respective widget directory

run `ags run app.ts`

bundle the widget using `ags bundle app.ts my-shell`

then execute it using `./my-shell`

## for nixos

clone the repository

```
git clone https://github.com/zenzawa/needy-widgets.git
```

cd into the respective widget directory

run `nix develop`

then `ags run app.ts`

to build

run `nix build`

then `./result/bin/my-shell`


## install every widget from a system flake

```nix
inputs.needy-widgets.url = "github:zenzawa/needy-widgets";
```

```nix
environment.systemPackages = [
  inputs.needy-widgets.packages.${pkgs.system}.default
];
```


# About widgets

## Ame

- It displays ame/kAngel animations. 
- The animations switch every 15 seconds.
- Click on the widget to switch between ame and kAngel

## Depaz

- click on the widget to consume meds

## SNS

- shows ame/kAngel images
- changes the images every 2 mins
- click on the widget to change the image


# Demo 

https://www.reddit.com/r/unixporn/comments/1ubpkto/kde_needy_streamer_overload_inspired_rice/
