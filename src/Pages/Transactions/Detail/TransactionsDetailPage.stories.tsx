import { FORMAT_CAP } from "@msqd/lydia/Components/Formatter/bodyLimits";
import { ToastProvider } from "@msqd/lydia/Components/Toast";
import {
  LYDIAN_JPEG_DATA_URL,
  LYDIAN_PNG_DATA_URL,
} from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.images.samples";
import { sampleDetailedTransaction } from "@msqd/lydia/Elements/Transactions/TransactionsDetailPage.samples";
import { HOSTILE_MARKUP, HOSTILE_REQUEST_TARGETS } from "@msqd/lydia/hostileInputs.test-utils";
import type { ContentType, DetailedTransaction } from "@msqd/lydia/Models/Transactions/types";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { TransactionsDetailPage } from "./TransactionsDetailPage";

// Toast wrapper for proper functionality
const ToastWrapper = (Story: React.ComponentType) => (
  <ToastProvider>
    <Story />
  </ToastProvider>
);

const meta = {
  title: "Pages/Transactions/Detail",
  component: TransactionsDetailPage,
  parameters: {
    layout: "fullscreen",
    docs: {
      description: {
        component:
          "TransactionsDetailPage provides a detailed view of HTTP transaction data using a pane-based layout similar to the filter sidebar. Features include transaction metadata with HTTP-specific fields, request/response details with content type-aware formatting, performance metrics, and copy-to-clipboard functionality. It draws its sections only: the caller provides the layout, the title and the heading level.",
      },
    },
  },
  decorators: [ToastWrapper],
  args: {
    transaction: sampleDetailedTransaction,
  },
} satisfies Meta<typeof TransactionsDetailPage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultView: Story = {
  args: {},
  parameters: {
    docs: {
      description: {
        story:
          "View of an HTTP transaction detail showing metadata, request and response information with headers and body content formatted according to content type.",
      },
    },
  },
};

export const DrawerView: Story = {
  parameters: {
    layout: "centered",
    docs: {
      description: {
        story: "Transaction detail inside a narrow container, as in a sidebar or overlay.",
      },
    },
  },
  decorators: [
    (Story) => (
      <div className="h-96 w-80 border border-gray-200 rounded-md overflow-hidden">
        <Story />
      </div>
    ),
    ...meta.decorators,
  ],
};

export const WithCustomStyling: Story = {
  args: {
    className: "bg-gray-50 p-6",
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction detail page with custom background color and padding.",
      },
    },
  },
};

// Helper function to create a transaction with specific content type
const createTransactionWithContent = (
  id: string,
  contentType: ContentType,
  requestBody: any,
  responseBody: any,
  additionalProps?: Partial<DetailedTransaction>,
): DetailedTransaction => ({
  id,
  url: `/api/content/${contentType}`,
  httpRequestMethod: "GET",
  status: "Successful",
  httpResponseStatusCode: 200,
  timestamp: new Date().toISOString(),
  responseTime: Math.floor(Math.random() * 200) + 50,
  client: "Test Client",
  apiName: "content-api",
  userAgentOriginal: "TestClient/1.0",
  networkPeerAddress: "127.0.0.1",
  request: {
    headers: [
      { name: "Accept", value: "*/*" },
      { name: "User-Agent", value: "TestClient/1.0" },
    ],
    body: requestBody,
    contentType: requestBody ? "json" : undefined,
    size: requestBody ? JSON.stringify(requestBody).length : 0,
  },
  response: {
    headers: [
      { name: "Server", value: "nginx/1.25.0" },
      { name: "Cache-Control", value: "no-cache" },
    ],
    body: responseBody,
    contentType,
    size: typeof responseBody === "string" ? responseBody.length : 1024,
  },
  ...additionalProps,
});

// JSON Response Example
export const JsonResponse: Story = {
  args: {
    transaction: createTransactionWithContent(
      "tx-json",
      "json",
      { query: "users", limit: 10 },
      {
        users: [
          { id: 1, name: "John Doe", email: "john@example.com", role: "admin" },
          { id: 2, name: "Jane Smith", email: "jane@example.com", role: "user" },
          { id: 3, name: "Bob Johnson", email: "bob@example.com", role: "user" },
        ],
        pagination: {
          page: 1,
          limit: 10,
          total: 3,
          totalPages: 1,
        },
        metadata: {
          timestamp: new Date().toISOString(),
          version: "1.0",
        },
      },
    ),
  },
  parameters: {
    docs: {
      description: {
        story:
          "Transaction with JSON request and response bodies. Shows syntax highlighting and formatting for JSON content.",
      },
    },
  },
};

// XML Response Example
export const XmlResponse: Story = {
  args: {
    transaction: createTransactionWithContent(
      "tx-xml",
      "xml",
      null,
      `<?xml version="1.0" encoding="UTF-8"?>
<catalog>
  <book id="bk101">
    <author>Gambardella, Matthew</author>
    <title>XML Developer's Guide</title>
    <genre>Computer</genre>
    <price>44.95</price>
    <publish_date>2000-10-01</publish_date>
    <description>An in-depth look at creating applications with XML.</description>
  </book>
  <book id="bk102">
    <author>Ralls, Kim</author>
    <title>Midnight Rain</title>
    <genre>Fantasy</genre>
    <price>5.95</price>
    <publish_date>2000-12-16</publish_date>
    <description>A former architect battles corporate zombies.</description>
  </book>
</catalog>`,
      { httpRequestMethod: "GET", url: "/api/catalog/books.xml" },
    ),
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction with XML response body. Shows syntax highlighting for XML content.",
      },
    },
  },
};

// Plain Text Response Example
export const PlainTextResponse: Story = {
  args: {
    transaction: createTransactionWithContent(
      "tx-text",
      "text",
      null,
      `Lorem ipsum dolor sit amet, consectetur adipiscing elit. 
Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.
Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris.

Status Report:
- System: Operational
- Database: Connected
- Cache: Active
- Queue: 42 items pending

Last updated: ${new Date().toLocaleString()}`,
      { url: "/api/status/report.txt" },
    ),
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction with plain text response body. Shows simple text formatting without syntax highlighting.",
      },
    },
  },
};

// HTML Response Example
export const HtmlResponse: Story = {
  args: {
    transaction: createTransactionWithContent(
      "tx-html",
      "html",
      null,
      `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>API Documentation</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        h1 { color: #333; }
        .endpoint { background: #f4f4f4; padding: 10px; margin: 10px 0; }
        code { background: #e0e0e0; padding: 2px 4px; }
    </style>
</head>
<body>
    <h1>API Documentation</h1>
    <p>Welcome to our API documentation. Below you'll find available endpoints:</p>
    
    <div class="endpoint">
        <h2>GET /api/users</h2>
        <p>Retrieve a list of users</p>
        <p>Parameters: <code>limit</code>, <code>offset</code></p>
    </div>
    
    <div class="endpoint">
        <h2>POST /api/users</h2>
        <p>Create a new user</p>
        <p>Body: <code>{ name, email, password }</code></p>
    </div>
</body>
</html>`,
      { url: "/api/docs/index.html" },
    ),
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction with HTML response body. Shows syntax highlighting for HTML markup.",
      },
    },
  },
};

// Image Response Example (PNG)
export const ImagePngResponse: Story = {
  args: {
    transaction: createTransactionWithContent("tx-image-png", "image", null, LYDIAN_PNG_DATA_URL, {
      url: "/api/images/c-lydian.png",
      response: {
        headers: [
          { name: "Content-Type", value: "image/png" },
          { name: "Content-Length", value: "8933" },
          { name: "Cache-Control", value: "public, max-age=3600" },
        ],
        body: LYDIAN_PNG_DATA_URL,
        contentType: "image",
        size: 67,
      },
    }),
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction with PNG image response, shown as the image with a download button.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector<HTMLImageElement>('img[src^="data:image/png"]')?.naturalWidth).toBeGreaterThan(
        1,
      ),
    );
  },
};

// Image whose body is only a placeholder string
export const ImagePlaceholder: Story = {
  args: {
    transaction: createTransactionWithContent("tx-image-placeholder", "image", null, "[Binary PNG data]", {
      url: "/api/images/pixel.png",
      response: {
        headers: [
          { name: "Content-Type", value: "image/png" },
          { name: "Content-Length", value: "67" },
        ],
        body: "[Binary PNG data]",
        contentType: "image",
        size: 67,
      },
    }),
  },
  parameters: {
    docs: {
      description: {
        story: "Image response whose body was not captured, only a `[Binary` placeholder: shown with its size.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText("[Binary PNG data]")).toBeVisible();
    await expect(canvasElement.querySelector("img")).toBeNull();
  },
};

// Image Response Example (JPEG)
export const ImageJpegResponse: Story = {
  args: {
    transaction: createTransactionWithContent("tx-image-jpeg", "image", null, LYDIAN_JPEG_DATA_URL, {
      url: "/api/images/c-lydian.jpg",
      response: {
        headers: [
          { name: "Content-Type", value: "image/jpeg" },
          { name: "Content-Length", value: "285" },
          { name: "Cache-Control", value: "public, max-age=3600" },
        ],
        body: LYDIAN_JPEG_DATA_URL,
        contentType: "image",
        size: 285,
      },
    }),
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction with JPEG image response, shown as the image with a download button.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    await waitFor(() =>
      expect(
        canvasElement.querySelector<HTMLImageElement>('img[src^="data:image/jpeg"]')?.naturalWidth,
      ).toBeGreaterThan(1),
    );
  },
};

// PDF Response Example
export const PdfResponse: Story = {
  args: {
    transaction: createTransactionWithContent(
      "tx-pdf",
      "binary",
      null,
      "data:application/pdf;base64,JVBERi0xLjMNCiXi48/TDQoNCjEgMCBvYmoNCjw8DQovVHlwZSAvQ2F0YWxvZw0KL091dGxpbmVzIDIgMCBSDQovUGFnZXMgMyAwIFINCj4+DQplbmRvYmoNCg0KMiAwIG9iag0KPDwNCi9UeXBlIC9PdXRsaW5lcw0KL0NvdW50IDANCj4+DQplbmRvYmoNCg0KMyAwIG9iag0KPDwNCi9UeXBlIC9QYWdlcw0KL0NvdW50IDENCi9LaWRzIFsgNCAwIFIgXSANCj4+DQplbmRvYmoNCg0KNCAwIG9iag0KPDwNCi9UeXBlIC9QYWdlDQovUGFyZW50IDMgMCBSDQovUmVzb3VyY2VzIDw8DQovRm9udCA8PA0KL0YxIDkgMCBSIA0KPj4NCi9Qcm9jU2V0IDggMCBSDQo+Pg0KL01lZGlhQm94IFswIDAgNjEyLjAwMDAgNzkyLjAwMDBdDQovQ29udGVudHMgNSAwIFINCj4+DQplbmRvYmoNCg0KNSAwIG9iag0KPDwgL0xlbmd0aCAxMDc0ID4+DQpzdHJlYW0NCjIgSg0KQlQNCjAgMCAwIHJnDQovRjEgMDAyNyBUZg0KNTcuMzc1MCA3MjIuMjgwMCBUZA0KKCBBIFNpbXBsZSBQREYgRmlsZSApIFRqDQpFVA0KQlQNCi9GMSAwMDEwIFRmDQo2OS4yNTAwIDY4OC42MDgwIFRkDQooIFRoaXMgaXMgYSBzYW1wbGUgUERGIGRvY3VtZW50IHRoYXQgY2FuIGJlIHByZXZpZXdlZCBpbiB0aGUgVHJhbnNhY3Rpb24gRGV0YWlsIFBhZ2UuICkgVGoNCkVUDQplbmRzdHJlYW0NCmVuZG9iag0KDQo2IDAgb2JqDQo8PA0KL1R5cGUgL1BhZ2UNCi9QYXJlbnQgMyAwIFINCi9SZXNvdXJjZXMgPDwNCi9Gb250IDw8DQovRjEgOSAwIFIgDQo+Pg0KL1Byb2NTZXQgOCAwIFINCj4+DQovTWVkaWFCb3ggWzAgMCA2MTIuMDAwMCA3OTIuMDAwMF0NCi9Db250ZW50cyA3IDAgUg0KPj4NCmVuZG9iag0KDQo3IDAgb2JqDQo8PCAvTGVuZ3RoIDY3NiA+Pg0Kc3RyZWFtDQoyIEoNCkJUDQowIDAgMCByZw0KL0YxIDAwMjcgVGYNCjU3LjM3NTAgNzIyLjI4MDAgVGQNCiggQSBTaW1wbGUgUERGIEZpbGUgKSBUag0KRVQNCkJUDQovRjEgMDAxMCBUZg0KNjkuMjUwMCA2ODguNjA4MCBUZA0KKCBUaGlzIGlzIGEgc2ltcGxlIHNtYWxsIFBERiBmaWxlIC0gKSBUag0KRVQNCmVuZHN0cmVhbQ0KZW5kb2JqDQo4IDAgb2JqDQpbL1BERiAvVGV4dCBdDQplbmRvYmoNCjkgMCBvYmoNCjw8DQovVHlwZSAvRm9udA0KL1N1YnR5cGUgL1R5cGUxDQovTmFtZSAvRjENCi9CYXNlRm9udCAvSGVsdmV0aWNhDQovRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZw0KPj4NCmVuZG9iag0KDQp4cmVmDQowIDEwDQowMDAwMDAwMDAwIDY1NTM1IGYNCjAwMDAwMDAwMDkgMDAwMDAgbg0KMDAwMDAwMDA3NCAwMDAwMCBuDQowMDAwMDAwMTIwIDAwMDAwIG4NCjAwMDAwMDAxNzkgMDAwMDAgbg0KMDAwMDAwMDM2NCAwMDAwMCBuDQowMDAwMDAxNTIyIDAwMDAwIG4NCjAwMDAwMDE2OTAgMDAwMDAgbg0KMDAwMDAwMjQyMyAwMDAwMCBuDQowMDAwMDAyNDU2IDAwMDAwIG4NCnRyYWlsZXINCjw8DQovU2l6ZSAxMA0KL1Jvb3QgMSAwIFINCi9JbmZvIDEwIDAgUg0KPj4NCnN0YXJ0eHJlZg0KMjYwMA0KJSVFT0YNCg==",
      {
        url: "/api/reports/monthly-report.pdf",
        response: {
          headers: [
            { name: "Content-Type", value: "application/pdf" },
            { name: "Content-Disposition", value: "attachment; filename=monthly-report.pdf" },
            { name: "Content-Length", value: "2600" },
          ],
          body: "data:application/pdf;base64,JVBERi0xLjMNCiXi48/TDQoNCjEgMCBvYmoNCjw8DQovVHlwZSAvQ2F0YWxvZw0KL091dGxpbmVzIDIgMCBSDQovUGFnZXMgMyAwIFINCj4+DQplbmRvYmoNCg0KMiAwIG9iag0KPDwNCi9UeXBlIC9PdXRsaW5lcw0KL0NvdW50IDANCj4+DQplbmRvYmoNCg0KMyAwIG9iag0KPDwNCi9UeXBlIC9QYWdlcw0KL0NvdW50IDENCi9LaWRzIFsgNCAwIFIgXSANCj4+DQplbmRvYmoNCg0KNCAwIG9iag0KPDwNCi9UeXBlIC9QYWdlDQovUGFyZW50IDMgMCBSDQovUmVzb3VyY2VzIDw8DQovRm9udCA8PA0KL0YxIDkgMCBSIA0KPj4NCi9Qcm9jU2V0IDggMCBSDQo+Pg0KL01lZGlhQm94IFswIDAgNjEyLjAwMDAgNzkyLjAwMDBdDQovQ29udGVudHMgNSAwIFINCj4+DQplbmRvYmoNCg0KNSAwIG9iag0KPDwgL0xlbmd0aCAxMDc0ID4+DQpzdHJlYW0NCjIgSg0KQlQNCjAgMCAwIHJnDQovRjEgMDAyNyBUZg0KNTcuMzc1MCA3MjIuMjgwMCBUZA0KKCBBIFNpbXBsZSBQREYgRmlsZSApIFRqDQpFVA0KQlQNCi9GMSAwMDEwIFRmDQo2OS4yNTAwIDY4OC42MDgwIFRkDQooIFRoaXMgaXMgYSBzYW1wbGUgUERGIGRvY3VtZW50IHRoYXQgY2FuIGJlIHByZXZpZXdlZCBpbiB0aGUgVHJhbnNhY3Rpb24gRGV0YWlsIFBhZ2UuICkgVGoNCkVUDQplbmRzdHJlYW0NCmVuZG9iag0KDQo2IDAgb2JqDQo8PA0KL1R5cGUgL1BhZ2UNCi9QYXJlbnQgMyAwIFINCi9SZXNvdXJjZXMgPDwNCi9Gb250IDw8DQovRjEgOSAwIFIgDQo+Pg0KL1Byb2NTZXQgOCAwIFINCj4+DQovTWVkaWFCb3ggWzAgMCA2MTIuMDAwMCA3OTIuMDAwMF0NCi9Db250ZW50cyA3IDAgUg0KPj4NCmVuZG9iag0KDQo3IDAgb2JqDQo8PCAvTGVuZ3RoIDY3NiA+Pg0Kc3RyZWFtDQoyIEoNCkJUDQowIDAgMCByZw0KL0YxIDAwMjcgVGYNCjU3LjM3NTAgNzIyLjI4MDAgVGQNCiggQSBTaW1wbGUgUERGIEZpbGUgKSBUag0KRVQNCkJUDQovRjEgMDAxMCBUZg0KNjkuMjUwMCA2ODguNjA4MCBUZA0KKCBUaGlzIGlzIGEgc2ltcGxlIHNtYWxsIFBERiBmaWxlIC0gKSBUag0KRVQNCmVuZHN0cmVhbQ0KZW5kb2JqDQo4IDAgb2JqDQpbL1BERiAvVGV4dCBdDQplbmRvYmoNCjkgMCBvYmoNCjw8DQovVHlwZSAvRm9udA0KL1N1YnR5cGUgL1R5cGUxDQovTmFtZSAvRjENCi9CYXNlRm9udCAvSGVsdmV0aWNhDQovRW5jb2RpbmcgL1dpbkFuc2lFbmNvZGluZw0KPj4NCmVuZG9iag0KDQp4cmVmDQowIDEwDQowMDAwMDAwMDAwIDY1NTM1IGYNCjAwMDAwMDAwMDkgMDAwMDAgbg0KMDAwMDAwMDA3NCAwMDAwMCBuDQowMDAwMDAwMTIwIDAwMDAwIG4NCjAwMDAwMDAxNzkgMDAwMDAgbg0KMDAwMDAwMDM2NCAwMDAwMCBuDQowMDAwMDAxNTIyIDAwMDAwIG4NCjAwMDAwMDE2OTAgMDAwMDAgbg0KMDAwMDAwMjQyMyAwMDAwMCBuDQowMDAwMDAyNDU2IDAwMDAwIG4NCnRyYWlsZXINCjw8DQovU2l6ZSAxMA0KL1Jvb3QgMSAwIFINCi9JbmZvIDEwIDAgUg0KPj4NCnN0YXJ0eHJlZg0KMjYwMA0KJSVFT0YNCg==",
          contentType: "binary",
          size: 2600,
        },
      },
    ),
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction with PDF response. Shows PDF preview in an iframe with download button.",
      },
    },
  },
};

// 16 bytes: 0x00 to 0x0f
const BINARY_DATA_URL = "data:application/octet-stream;base64,AAECAwQFBgcICQoLDA0ODw==";

// Binary Response Example
export const BinaryResponse: Story = {
  args: {
    transaction: createTransactionWithContent("tx-binary", "binary", null, BINARY_DATA_URL, {
      url: "/api/files/data.bin",
      httpRequestMethod: "GET",
      response: {
        headers: [
          { name: "Content-Type", value: "application/octet-stream" },
          { name: "Content-Length", value: "16" },
          { name: "Content-Disposition", value: "attachment; filename=data.bin" },
        ],
        body: BINARY_DATA_URL,
        contentType: "binary",
        size: 16,
      },
    }),
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction with generic binary response: a binary notice with file size and a download button.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByRole("button", { name: /Download/ })).toBeVisible();
  },
};

// Binary Response With An Extended Filename Example
export const BinaryResponseExtendedFilename: Story = {
  args: {
    transaction: createTransactionWithContent("tx-binary-extended", "binary", null, "data:text/plain,a,b", {
      url: "/api/files/rates",
      httpRequestMethod: "GET",
      response: {
        headers: [
          { name: "Content-Type", value: "text/plain" },
          { name: "Content-Disposition", value: "attachment; filename*=UTF-8''%E2%82%AC%20rates.html" },
        ],
        body: "data:text/plain,a,b",
        contentType: "binary",
      },
    }),
  },
  parameters: {
    docs: {
      description: {
        story:
          "Binary response whose filename comes from `filename*` (shown as `€ rates.html`) and whose body is a non-base64 data URL: Download saves `a,b`.",
      },
    },
  },
};

const largeJsonDocument = {
  metadata: {
    generated: new Date().toISOString(),
    records: 1000,
  },
  data: Array.from({ length: 1000 }, (_, i) => ({
    id: i + 1,
    uuid: `uuid-${i + 1}`,
    name: `Record ${i + 1}`,
    description: `This is a detailed description for record ${i + 1}`,
    status: i % 3 === 0 ? "active" : i % 3 === 1 ? "pending" : "inactive",
    created: new Date(Date.now() - i * 86400000).toISOString(),
    updated: new Date(Date.now() - i * 43200000).toISOString(),
    tags: [`tag${i % 10}`, `category${i % 5}`, `type${i % 3}`],
    metrics: {
      views: Math.floor(Math.random() * 10000),
      clicks: Math.floor(Math.random() * 1000),
      conversions: Math.floor(Math.random() * 100),
    },
  })),
};

// Large JSON Response Example
export const LargeJsonResponse: Story = {
  args: {
    transaction: createTransactionWithContent("tx-large-json", "json", null, largeJsonDocument, {
      url: "/api/data/export?limit=1000",
      responseTime: 523,
      response: {
        headers: [
          { name: "Content-Type", value: "application/json" },
          { name: "X-Total-Records", value: "1000" },
          { name: "X-Response-Time", value: "523ms" },
        ],
        body: largeJsonDocument,
        contentType: "json",
        size: 125000,
      },
    }),
  },
  parameters: {
    docs: {
      description: {
        story:
          "Transaction with large JSON response (1000 records). Demonstrates virtualization and performance features of the code formatter.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The code box draws only the lines in view: scroll to the end of the document.
    const code = await canvas.findByRole("group", { name: "Code" });
    code.scrollTop = code.scrollHeight;
    await expect(await canvas.findByText(/Record 1000/)).toBeVisible();
  },
};

// Error Response Examples
export const ErrorJsonResponse: Story = {
  args: {
    transaction: createTransactionWithContent(
      "tx-error-json",
      "json",
      { username: "admin", password: "wrong" },
      {
        error: {
          code: "AUTH_FAILED",
          message: "Invalid username or password",
          details: {
            attempts: 3,
            maxAttempts: 5,
            lockoutTime: null,
          },
        },
        timestamp: new Date().toISOString(),
      },
      {
        status: "Failed",
        httpResponseStatusCode: 401,
        url: "/api/auth/login",
        httpRequestMethod: "POST",
      },
    ),
  },
  parameters: {
    docs: {
      description: {
        story: "Failed transaction with JSON error response. Shows how error responses are formatted.",
      },
    },
  },
};

// Mixed Content Example (Form Data)
export const FormDataResponse: Story = {
  args: {
    transaction: createTransactionWithContent(
      "tx-form",
      "json",
      {
        _formData: "name=John+Doe&email=john%40example.com&message=Hello+World",
      },
      {
        success: true,
        id: "msg-123",
        message: "Form submitted successfully",
      },
      {
        url: "/api/contact/submit",
        httpRequestMethod: "POST",
        request: {
          headers: [
            { name: "Content-Type", value: "application/x-www-form-urlencoded" },
            { name: "Content-Length", value: "63" },
          ],
          body: "name=John+Doe&email=john%40example.com&message=Hello+World",
          contentType: "text",
          size: 63,
        },
      },
    ),
  },
  parameters: {
    docs: {
      description: {
        story: "Transaction with form data request and JSON response. Shows handling of URL-encoded form data.",
      },
    },
  },
};

const minifiedHtml = (size: number) =>
  `<!doctype html><html><body>${'<div class="row"><a href="/p/1">link</a></div>'.repeat(Math.ceil(size / 42))}</body></html>`;

const withHtmlBody = (id: string, body: string) =>
  createTransactionWithContent(id, "html", undefined, body, { url: "/catalog" });

const bodyStateParameters = (story: string) => ({
  controls: { exclude: ["transaction"] },
  docs: { description: { story } },
});

export const BodyHighlighted: Story = {
  args: { transaction: withHtmlBody("tx-body-highlighted", minifiedHtml(2_000)) },
  parameters: bodyStateParameters("Up to 100 KB: highlighted, painted right after the drawer opens."),
};

export const BodyPlain: Story = {
  args: { transaction: withHtmlBody("tx-body-plain", minifiedHtml(500_000)) },
  parameters: bodyStateParameters("Between 100 KB and 2 MB: plain text with a notice."),
};

export const BodyPreview: Story = {
  args: { transaction: withHtmlBody("tx-body-preview", minifiedHtml(2_500_000)) },
  parameters: bodyStateParameters(
    "Over 2 MB: the Response section starts collapsed; open it for the first 64 KB, Show all and a download.",
  ),
};

export const BodyExpanded: Story = {
  args: BodyPreview.args,
  parameters: bodyStateParameters("Over 2 MB after Show all: the whole body as plain text, with a way back."),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole("button", { name: /Response/ }));
    await userEvent.click(await canvas.findByRole("button", { name: "Show all" }));
    await expect(await canvas.findByRole("button", { name: "Show preview only" })).toBeVisible();
  },
};

export const RequestHeadersChangedByProxy: Story = {
  args: {
    transaction: {
      ...sampleDetailedTransaction,
      request: {
        ...sampleDetailedTransaction.request,
        // As forwarded upstream.
        headers: [
          { name: "Accept", value: "application/json" },
          { name: "Host", value: "users.internal:8080" },
          { name: "X-Forwarded-For", value: "203.0.113.7" },
        ],
        // As received from the client.
        baselineHeaders: [
          { name: "Accept", value: "application/json" },
          { name: "Host", value: "api.example.com" },
          { name: "Proxy-Authorization", value: "Basic ZGVtbzpkZW1v" },
        ],
      },
    },
  },
  parameters: {
    docs: {
      description: {
        story:
          "A proxy changed the request: with `baselineHeaders` (as received), `headers` (as forwarded) show as a diff. `Accept` is kept, `Proxy-Authorization` removed, `X-Forwarded-For` added and `Host` changed.",
      },
    },
  },
  play: async ({ canvasElement }) => {
    const request = within(within(canvasElement).getByRole("group", { name: "Request headers" }));
    await expect(request.getAllByRole("img", { name: "removed" })).toHaveLength(2);
    await expect(request.getAllByRole("img", { name: "added" })).toHaveLength(2);
  },
};

/** Fails on an element a captured value could have created: the page itself draws none of these. */
const expectNothingInjected = async (canvasElement: HTMLElement) => {
  const injected = Array.from(canvasElement.querySelectorAll("*")).filter(
    (element) =>
      element.matches("script, img, iframe, object, embed") ||
      element.getAttributeNames().some((name) => name.startsWith("on")),
  );
  await expect(injected.map((element) => element.outerHTML.slice(0, 200))).toEqual([]);
};

/** What every hostile story ends on: nothing injected, and both sections, open, still fold and unfold. */
const expectInertAndFoldable = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expectNothingInjected(canvasElement);

  for (const title of ["Request", "Response"]) {
    const toggle = canvas.getByRole("button", { name: title });
    const content = () => canvas.queryByRole("group", { name: `${title} headers` });
    await expect(content()).toBeVisible();
    await userEvent.click(toggle);
    await waitFor(() => expect(content()).toBeNull());
    await userEvent.click(toggle);
    await waitFor(() => expect(content()).toBeVisible());
  }

  await expectNothingInjected(canvasElement);
};

const UNPARSEABLE_URL = `${HOSTILE_REQUEST_TARGETS[0]}?q=${HOSTILE_MARKUP[0]}`;

export const UnparseableUrl: Story = {
  args: {
    transaction: createTransactionWithContent("tx-hostile-url", "text", null, "Bad request", {
      url: UNPARSEABLE_URL,
    }),
  },
  parameters: bodyStateParameters(
    "A request target that does not parse as a URL and carries markup: path and query are shown as received.",
  ),
  play: async ({ canvasElement }) => {
    await expectInertAndFoldable(canvasElement);
    const canvas = within(canvasElement);
    await expect(canvas.getByText(HOSTILE_REQUEST_TARGETS[0])).toBeVisible();
    await expect(canvas.getByText(`?q=${HOSTILE_MARKUP[0]}`)).toBeInTheDocument();
    // The metadata section starts closed, and draws the whole URL once open.
    await userEvent.click(canvas.getByRole("button", { name: /^GET/ }));
    await canvas.findByRole("button", { name: "Copy" });
    await expectNothingInjected(canvasElement);
    await expect(canvas.getByText(UNPARSEABLE_URL)).toBeVisible();
  },
};

export const MarkupInHeaderValue: Story = {
  args: {
    transaction: createTransactionWithContent("tx-hostile-header", "text", null, "OK", {
      request: { headers: [{ name: "X-Comment", value: HOSTILE_MARKUP[0] }] },
    }),
  },
  parameters: bodyStateParameters("A header value carrying an `onerror` handler: shown as text."),
  play: async ({ canvasElement }) => {
    await expectInertAndFoldable(canvasElement);
    const headers = within(within(canvasElement).getByRole("group", { name: "Request headers" }));
    await expect(headers.getByText(HOSTILE_MARKUP[0])).toBeVisible();
  },
};

// One line, just over the size above which a body is previewed: built here, not written.
const oversizedHtml = HOSTILE_MARKUP[2].repeat(Math.floor(FORMAT_CAP / HOSTILE_MARKUP[2].length) + 1);

export const HtmlBodyOverTwoMegabytes: Story = {
  args: { transaction: withHtmlBody("tx-hostile-oversized", oversizedHtml) },
  parameters: bodyStateParameters(
    "A one-line HTML body just over 2 MB, made of markup that would run: the Response section starts collapsed, and opens on a preview in plain text.",
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const response = await canvas.findByRole("button", { name: "Response" });
    await expect(response).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(response);
    await canvas.findByRole("region", { name: "Body preview" });
    await expectInertAndFoldable(canvasElement);
    await expect(canvas.getByRole("region", { name: "Body preview" })).toHaveTextContent(HOSTILE_MARKUP[2]);
    // The whole body is drawn on request only, by another renderer than the preview.
    await userEvent.click(canvas.getByRole("button", { name: "Show all" }));
    const body = await canvas.findByRole("group", { name: "Code" });
    await expectNothingInjected(canvasElement);
    await expect(body).toHaveTextContent(HOSTILE_MARKUP[2]);
  },
};

const markupAsPdf = HOSTILE_MARKUP.join(" ");

export const MarkupLabelledAsPdf: Story = {
  args: {
    transaction: createTransactionWithContent("tx-hostile-pdf", "binary", null, markupAsPdf, {
      response: {
        headers: [{ name: "Content-Type", value: "application/pdf" }],
        body: markupAsPdf,
        mediaType: "application/pdf",
      },
    }),
  },
  parameters: bodyStateParameters(
    "Markup sent as text and labelled `application/pdf`: a file card with a download, never a frame.",
  ),
  play: async ({ canvasElement }) => {
    await expectInertAndFoldable(canvasElement);
    const canvas = within(canvasElement);
    await expect(canvas.getByText(markupAsPdf)).toBeVisible();
    await expect(canvas.getByText("Filename: file.pdf")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Download" })).toBeVisible();
  },
};
