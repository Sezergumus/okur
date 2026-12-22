// SPDX-License-Identifier: MIT
import { destroy, flush, initOkur, track } from "./core";

if (typeof window !== "undefined") {
  initOkur();
}

export { destroy, flush, track };
