import * as SecureStore from "expo-secure-store";

const CHUNK_SIZE = 1800;
const MAX_CHUNKS = 32;
const MANIFEST_PREFIX = "veyro-secure-v1:";

type ChunkManifest = {
  chunks: number;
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

function chunkKey(key: string, index: number) {
  return `${key}.chunk.${index}`;
}

function parseManifest(value: string | null): ChunkManifest | null {
  if (!value?.startsWith(MANIFEST_PREFIX)) {
    return null;
  }

  try {
    const parsed = JSON.parse(value.slice(MANIFEST_PREFIX.length)) as {
      chunks?: unknown;
    };

    if (
      typeof parsed.chunks !== "number" ||
      !Number.isInteger(parsed.chunks) ||
      parsed.chunks < 1 ||
      parsed.chunks > MAX_CHUNKS
    ) {
      return null;
    }

    return { chunks: parsed.chunks };
  } catch {
    return null;
  }
}

async function removeChunks(key: string, count: number) {
  await Promise.all(
    Array.from({ length: count }, (_, index) =>
      SecureStore.deleteItemAsync(chunkKey(key, index))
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
          SecureStore.getItemAsync(chunkKey(key, index))
        )
      );

      if (chunks.some((chunk) => chunk === null)) {
        await removeChunks(key, manifest.chunks);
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
        await removeChunks(key, manifest.chunks);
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

      await Promise.all(
        chunks.map((chunk, index) =>
          SecureStore.setItemAsync(chunkKey(key, index), chunk)
        )
      );
      await SecureStore.setItemAsync(
        key,
        `${MANIFEST_PREFIX}${JSON.stringify({ chunks: chunks.length })}`
      );

      if (previousManifest && previousManifest.chunks > chunks.length) {
        await Promise.all(
          Array.from(
            { length: previousManifest.chunks - chunks.length },
            (_, index) =>
              SecureStore.deleteItemAsync(chunkKey(key, chunks.length + index))
          )
        );
      }
    } catch {
      await Promise.allSettled(
        chunks.map((_, index) =>
          SecureStore.deleteItemAsync(chunkKey(key, index))
        )
      );
      throw new SecureStorageError("Secure data could not be saved.", "write");
    }
  }
};

export type SecureStorage = typeof secureStorage;
