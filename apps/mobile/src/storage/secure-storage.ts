import * as SecureStore from "expo-secure-store";

const CHUNK_SIZE = 1800;
const MAX_CHUNKS = 32;
const MANIFEST_PREFIX = "veyro-secure-v1:";

type ChunkManifest = {
  chunks: number;
  generation: string | null;
};

export class SecureStorageError extends Error {
  constructor(
    message: string,
    readonly operation: "read" | "remove" | "write"
  ) {
    super(message);
    this.name = "SecureStorageError";
  }
}

let generationCounter = 0;

function createGeneration() {
  generationCounter += 1;
  return `${Date.now().toString(36)}-${generationCounter.toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function chunkKey(key: string, index: number, generation: string | null) {
  return generation
    ? `${key}.generation.${generation}.chunk.${index}`
    : `${key}.chunk.${index}`;
}

function parseManifest(value: string | null): ChunkManifest | null {
  if (!value?.startsWith(MANIFEST_PREFIX)) {
    return null;
  }

  try {
    const parsed = JSON.parse(value.slice(MANIFEST_PREFIX.length)) as {
      chunks?: unknown;
      generation?: unknown;
    };

    if (
      typeof parsed.chunks !== "number" ||
      !Number.isInteger(parsed.chunks) ||
      parsed.chunks < 1 ||
      parsed.chunks > MAX_CHUNKS
    ) {
      return null;
    }

    if (
      parsed.generation !== undefined &&
      (typeof parsed.generation !== "string" || parsed.generation.length === 0)
    ) {
      return null;
    }

    return {
      chunks: parsed.chunks,
      generation:
        typeof parsed.generation === "string" ? parsed.generation : null
    };
  } catch {
    return null;
  }
}

async function removeChunks(key: string, manifest: ChunkManifest) {
  await Promise.all(
    Array.from({ length: manifest.chunks }, (_, index) =>
      SecureStore.deleteItemAsync(chunkKey(key, index, manifest.generation))
    )
  );
}

export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const storedValue = await SecureStore.getItemAsync(key);

      if (!storedValue) {
        return null;
      }

      if (!storedValue.startsWith(MANIFEST_PREFIX)) {
        return storedValue;
      }

      const manifest = parseManifest(storedValue);

      if (!manifest) {
        await SecureStore.deleteItemAsync(key);
        return null;
      }

      const chunks = await Promise.all(
        Array.from({ length: manifest.chunks }, (_, index) =>
          SecureStore.getItemAsync(chunkKey(key, index, manifest.generation))
        )
      );

      if (chunks.some((chunk) => chunk === null)) {
        await removeChunks(key, manifest);
        await SecureStore.deleteItemAsync(key);
        return null;
      }

      return chunks.join("");
    } catch {
      throw new SecureStorageError("Secure data could not be read.", "read");
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      const storedValue = await SecureStore.getItemAsync(key);
      const manifest = parseManifest(storedValue);

      if (manifest) {
        await removeChunks(key, manifest);
      }

      await SecureStore.deleteItemAsync(key);
    } catch {
      throw new SecureStorageError(
        "Secure data could not be removed.",
        "remove"
      );
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    const chunks = Array.from(
      { length: Math.max(1, Math.ceil(value.length / CHUNK_SIZE)) },
      (_, index) => value.slice(index * CHUNK_SIZE, (index + 1) * CHUNK_SIZE)
    );

    if (chunks.length > MAX_CHUNKS) {
      throw new SecureStorageError(
        "Secure data exceeds the supported encrypted storage size.",
        "write"
      );
    }

    try {
      const previousValue = await SecureStore.getItemAsync(key);
      const previousManifest = parseManifest(previousValue);
      const generation = createGeneration();
      const nextManifest = { chunks: chunks.length, generation };

      try {
        await Promise.all(
          chunks.map((chunk, index) =>
            SecureStore.setItemAsync(chunkKey(key, index, generation), chunk)
          )
        );
        await SecureStore.setItemAsync(
          key,
          `${MANIFEST_PREFIX}${JSON.stringify(nextManifest)}`
        );
      } catch {
        await removeChunks(key, nextManifest).catch(() => {});
        throw new SecureStorageError(
          "Secure data could not be saved.",
          "write"
        );
      }

      if (previousManifest) {
        await removeChunks(key, previousManifest).catch(() => {});
      }
    } catch (error) {
      if (error instanceof SecureStorageError) {
        throw error;
      }

      throw new SecureStorageError("Secure data could not be saved.", "write");
    }
  }
};

export type SecureStorage = typeof secureStorage;
