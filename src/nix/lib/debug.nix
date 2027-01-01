{__}: let
  inherit (__.debug) addErrorContext;
  inherit (__.asserts) assertMsg;

  assertMsgFn = {
    name,
    assertion,
    message,
  }:
    assertMsg assertion "${name}: ${message}";

  withContext = {
    name,
    assertion,
    message,
    context,
  }:
    addErrorContext "while ${context}" (
      assert assertMsgFn {
        inherit name assertion message;
      }; true
    );
in {inherit assertMsgFn withContext;}
