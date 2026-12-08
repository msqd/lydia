import type { ReactNode } from "react";

export interface ImageFrameProps {
  src: string;
  alt: string;
  /** Control under the image, such as a download. */
  action: ReactNode;
}

/** An image in a gray frame with its action below. */
export function ImageFrame({ src, alt, action }: ImageFrameProps) {
  return (
    <div className="space-y-4">
      <div className="bg-gray-50 rounded-md p-4">
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          className="max-w-full h-auto mx-auto"
          style={{ maxHeight: "400px" }}
        />
      </div>
      <div className="flex justify-center">{action}</div>
    </div>
  );
}
