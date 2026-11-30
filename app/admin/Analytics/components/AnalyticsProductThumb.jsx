"use client";

import { useState } from "react";
import Image from "next/image";
import { MdImageNotSupported } from "react-icons/md";

import { getThumbnailUrl } from "../../../../utils/functions";

export default function AnalyticsProductThumb({ imageUrl, name }) {
  const [failed, setFailed] = useState(false);
  const src =
    imageUrl && !failed
      ? `${process.env.NEXT_PUBLIC_API_IMAGE_BASE_URL}${getThumbnailUrl(imageUrl)}`
      : null;

  if (!src) {
    return (
      <span
        className="analytics-product-thumb analytics-product-thumb--empty"
        aria-hidden="true"
      >
        <MdImageNotSupported />
      </span>
    );
  }

  return (
    <span className="analytics-product-thumb">
      <Image
        src={src}
        alt={name || ""}
        width={48}
        height={48}
        sizes="48px"
        className="h-full w-full object-contain"
        onError={() => setFailed(true)}
      />
    </span>
  );
}
