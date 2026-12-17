import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { LYDIAN_PNG_DATA_URL } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.images.samples";
import { formatFileSize } from "@msqd/lydia/Models/Formatting";
import { decodeDataUrl } from "@msqd/lydia/Models/Http/dataUrl";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";
import { expect, within } from "storybook/test";
import { ContentRenderer, type ContentRendererProps } from "./ContentRenderer";

const meta = {
  title: "Elements/Transactions/ContentRenderer",
  component: ContentRenderer,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="w-full max-w-3xl p-4">
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Renders a body from its media type. `mediaType` decides how it is shown, parameters ignored. A body kept by the consumer is given as `source`: lydia links to it and never fetches it, so a large binary costs nothing to list. `content` and `contentType` are deprecated.",
      },
    },
  },
} satisfies Meta<typeof ContentRenderer>;

export default meta;
type Story = StoryObj<typeof meta>;

const attachment = (filename: string) => [{ name: "Content-Disposition", value: `attachment; filename="${filename}"` }];

export const Json: Story = {
  args: {
    mediaType: "application/json; charset=utf-8",
    content: { id: 42, status: "ok", items: [{ sku: "A-1", qty: 2 }] },
  },
};

export const Text: Story = {
  args: { mediaType: "text/plain", content: "Plain text, shown as it came." },
};

export const HtmlShownAsSource: Story = {
  args: { mediaType: "text/html", content: '<h1 onclick="alert(1)">Title</h1><script>alert(2)</script>' },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("h1, script")).toBeNull();
  },
};

export const Image: Story = {
  args: { mediaType: "image/png", content: LYDIAN_PNG_DATA_URL },
};

/** Draws the image from a URL; the story builds a blob URL so that it needs no network. */
const BlobImage = (props: ContentRendererProps) => {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const { bytes, mimeType } = decodeDataUrl(LYDIAN_PNG_DATA_URL);
    const blobUrl = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: mimeType }));
    setUrl(blobUrl);
    return () => URL.revokeObjectURL(blobUrl);
  }, []);
  return url === undefined ? null : <ContentRenderer {...props} source={{ url, size: 1024 }} />;
};

export const ImageFromUrl: Story = {
  args: { mediaType: "image/png; q=1" },
  render: (args) => <BlobImage {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole("img", { name: "Response image" })).toHaveAttribute(
      "src",
      expect.stringMatching(/^blob:/),
    );
  },
};

export const Binary: Story = {
  args: {
    mediaType: "application/octet-stream",
    source: { url: "https://files.example.com/export.bin", size: 10485760 },
    headers: attachment("export.bin"),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("export.bin")).toBeVisible();
    await expect(
      canvas.getByText(`application/octet-stream · ${formatFileSize(10485760)}`.replace(/\s/g, " ")),
    ).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Download" })).toHaveAttribute("download", "export.bin");
  },
};

export const BinaryWithoutFilename: Story = {
  args: {
    mediaType: "application/octet-stream",
    source: { url: "https://files.example.com/export.bin", size: 10485760 },
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Binary content, not shown.")).toBeVisible();
  },
};

export const BinarySizeUnknown: Story = {
  args: {
    mediaType: "application/zip",
    source: { url: "https://files.example.com/archive.zip" },
    headers: attachment("archive.zip"),
  },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("application/zip · size unknown")).toBeVisible();
  },
};

export const LongFilename: Story = {
  args: {
    mediaType: "application/pdf",
    source: { url: "https://files.example.com/report.pdf", size: 3 * 1024 ** 3 },
    headers: attachment(`${"quarterly-report-".repeat(12)}final.pdf`),
  },
};

export const UnsafeLink: Story = {
  args: { mediaType: "application/octet-stream", source: { url: "javascript:alert(1)", size: 12 } },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector("a")).toBeNull();
  },
};

export const LargeBody: Story = {
  args: {
    mediaType: "text/plain",
    content: "A long line of captured text.\n".repeat(Math.ceil(FORMAT_CAP / 30) + 1),
  },
};

export const Empty: Story = {
  args: { mediaType: "application/json", content: "" },
};

/** The in-memory props, kept for 0.x. */
export const DeprecatedContentType: Story = {
  args: {
    content: "[Binary data]",
    contentType: "binary",
    headers: [
      { name: "Content-Type", value: "application/octet-stream" },
      { name: "Content-Length", value: "10" },
    ],
  },
};
