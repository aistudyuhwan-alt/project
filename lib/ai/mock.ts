import type {VoiceProvider} from "./types";

export const demo: VoiceProvider = {
  async choose({variants,followUp}) {
    return Number(followUp) % variants.length;
  },
};
