import { requireOptionalNativeModule } from "expo";

export interface PlayAlternativeBilling {
  /** Checks the programme is available, shows Google's information screen and returns this purchase's transaction token. Rejects
   * with code `ERR_BILLING_CANCELED` when the person backs out, `ERR_BILLING_UNAVAILABLE` otherwise. */
  prepare(): Promise<string>;
}

/** Null off Android, and in a build made before the module was added. */
export default requireOptionalNativeModule<PlayAlternativeBilling>("PlayAlternativeBilling");
