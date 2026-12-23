type DownloadOptions = {
  /** What the file is, once unpacked. */
  type: string;
  headers?: HeadersInit;
  signal?: AbortSignal;
  /** Told of every piece that arrives, still packed. */
  onBytes?: (count: number) => void;
};

/** Downloads a gzip file and unpacks it as it arrives. Fails on one that is
 *  cut short or damaged: gzip carries a checksum. */
export async function downloadPacked(
  url: string,
  { type, headers, signal, onBytes }: DownloadOptions
): Promise<Blob> {
  const response = await fetch(url, { headers, signal });
  if (!response.ok || !response.body)
    throw new Error(`${response.status} for ${url}`);
  const unpacked = response.body
    .pipeThrough(
      new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
        transform: (piece, controller) => {
          onBytes?.(piece.byteLength);
          controller.enqueue(piece);
        },
      })
    )
    .pipeThrough(new DecompressionStream('gzip'));
  return new Response(unpacked, { headers: { 'Content-Type': type } }).blob();
}
