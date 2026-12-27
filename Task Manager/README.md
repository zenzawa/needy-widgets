Add it to your system flake. Keep your existing inputs and settings, and add the marked lines:

nix
{
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
    taskmanager.url = "github:zenzawa/TaskManager";   # add
  };

  outputs = { nixpkgs, ... }@inputs: {
    nixosConfigurations.HOSTNAME = nixpkgs.lib.nixosSystem {
      specialArgs = { inherit inputs; };           # add
      modules = [ ./configuration.nix ];
    };
  };
}

In configuration.nix, make sure inputs is in the arguments at the top:

nix
{ pkgs, inputs, ... }:
{
  environment.systemPackages = [
    inputs.taskmanager.packages.${pkgs.system}.default
  ];
}
