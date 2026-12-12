import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { MoodProfileSchema, type MoodProfile } from "@/lib/mood/schema";
import type { MoodInterpretationProvider } from "@/services/mood/mood-interpretation-provider";

const MOOD_INTERPRETATION_INSTRUCTIONS = `Interpret the user's emotional state, activity, environment, and listening context into the requested mood profile.
Do not recommend, name, or invent tracks, artists, albums, or playlists. Do not claim measured audio characteristics.
Use only cues supported by the user's description. Treat energyLevel and valence as subjective estimates from 0 to 1, or null when unclear.
Use confidence from 0 to 1. Mark the result ambiguous when the description is underspecified or supports multiple materially different interpretations, and provide one concise clarifying question in that case. Otherwise set clarifyingQuestion to null.
Suggested genres should be broad possibilities grounded in the description, not a list of tracks.`;

export class OpenAIMoodInterpretationProvider
  implements MoodInterpretationProvider
{
  readonly kind = "llm" as const;
  private readonly client: OpenAI;

  constructor(
    apiKey: string,
    private readonly model: string,
  ) {
    this.client = new OpenAI({ apiKey });
  }

  async interpret(
    description: string,
    options?: { signal?: AbortSignal },
  ): Promise<MoodProfile> {
    const response = await this.client.responses.parse({
      model: this.model,
      instructions: MOOD_INTERPRETATION_INSTRUCTIONS,
      input: description,
      text: {
        format: zodTextFormat(MoodProfileSchema, "mood_profile"),
      },
      reasoning: { effort: "none" },
      max_output_tokens: 512,
    }, { signal: options?.signal });

    if (!response.output_parsed) {
      throw new Error("OpenAI returned no structured mood profile.");
    }

    return MoodProfileSchema.parse(response.output_parsed);
  }
}
