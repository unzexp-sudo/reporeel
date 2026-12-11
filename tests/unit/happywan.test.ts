import { describe, expect, it, vi } from "vitest";
import { estimateHappyWanCostUsd, inputVideoRateUsdPerSecond, outputRateUsdPerSecond, readHappyWanConfig } from "@/config/video-ai";
import {
  buildCreateTaskBody,
  HappyWanClient,
  HappyWanError,
  type HappyWanCreateInput,
} from "@/server/ai/happywan";

const CONFIG = {
  apiKey: "test-key",
  workspaceId: "ws-test",
  region: "ap-southeast-1" as const,
  baseUrl: "https://ws-test.ap-southeast-1.maas.aliyuncs.com",
  defaultModel: "happywan-prime" as const,
  defaultResolution: "720P" as const,
};

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function input(overrides: Partial<HappyWanCreateInput> = {}): HappyWanCreateInput {
  return { prompt: "Slow violet haze drifting over a dark studio floor", duration: 5, ...overrides };
}

describe("HappyWan pricing", () => {
  it("uses Singapore list prices for standard and prime", () => {
    expect(outputRateUsdPerSecond("ap-southeast-1", "happywan", "720P")).toBe(0.1);
    expect(outputRateUsdPerSecond("ap-southeast-1", "happywan-prime", "720P")).toBe(0.14);
    expect(estimateHappyWanCostUsd({ region: "ap-southeast-1", model: "happywan", resolution: "720P", outputSeconds: 5 })).toBe(0.5);
    expect(estimateHappyWanCostUsd({ region: "ap-southeast-1", model: "happywan-prime", resolution: "720P", outputSeconds: 5 })).toBe(0.7);
  });

  it("prices 480P and 1080P tiers", () => {
    expect(estimateHappyWanCostUsd({ region: "ap-southeast-1", model: "happywan", resolution: "480P", outputSeconds: 2 })).toBe(0.1);
    expect(estimateHappyWanCostUsd({ region: "ap-southeast-1", model: "happywan", resolution: "1080P", outputSeconds: 30 })).toBe(6);
  });

  it("bills prime input video seconds at 60% and standard at 100%", () => {
    expect(inputVideoRateUsdPerSecond("ap-southeast-1", "happywan", "720P")).toBe(0.1);
    expect(inputVideoRateUsdPerSecond("ap-southeast-1", "happywan-prime", "720P")).toBeCloseTo(0.084, 5);
    expect(
      estimateHappyWanCostUsd({
        region: "ap-southeast-1",
        model: "happywan-prime",
        resolution: "720P",
        outputSeconds: 5,
        inputVideoSeconds: 10,
      }),
    ).toBeCloseTo(0.7 + 0.84, 3);
  });

  it("uses the cheaper global list outside Singapore", () => {
    expect(outputRateUsdPerSecond("cn-beijing", "happywan", "720P")).toBeCloseTo(0.082513, 6);
  });
});

describe("HappyWan config", () => {
  it("fails with an actionable message when the API key is missing", () => {
    expect(() => readHappyWanConfig({})).toThrow(/HAPPYWAN_API_KEY/);
  });

  it("requires a workspace id because HappyWan does not use the shared DashScope host", () => {
    expect(() => readHappyWanConfig({ HAPPYWAN_API_KEY: "k" })).toThrow(/HAPPYWAN_WORKSPACE_ID/);
  });

  it("builds the workspace-specific base URL", () => {
    const config = readHappyWanConfig({
      HAPPYWAN_API_KEY: "k",
      HAPPYWAN_WORKSPACE_ID: "ws-123",
      HAPPYWAN_REGION: "ap-southeast-1",
    });
    expect(config.baseUrl).toBe("https://ws-123.ap-southeast-1.maas.aliyuncs.com");
    expect(config.defaultModel).toBe("happywan-prime");
  });

  it("accepts DASHSCOPE_API_KEY as an alias", () => {
    const config = readHappyWanConfig({ DASHSCOPE_API_KEY: "k", HAPPYWAN_WORKSPACE_ID: "ws" });
    expect(config.apiKey).toBe("k");
  });
});

describe("HappyWan request body", () => {
  it("pins safe defaults: 9:16, silent, explicit duration, mp4", () => {
    const body = buildCreateTaskBody(input(), CONFIG);
    expect(body.model).toBe("happywan-prime");
    expect(body.parameters).toMatchObject({
      resolution: "720P",
      ratio: "9:16",
      duration: 5,
      audio: false,
      output_format: "mp4",
    });
  });

  it("never lets the API defaults (1080P, auto duration) through", () => {
    const body = buildCreateTaskBody(input({ duration: 3, resolution: "480P" }), CONFIG);
    expect((body.parameters as Record<string, unknown>).resolution).toBe("480P");
    expect((body.parameters as Record<string, unknown>).duration).toBe(3);
  });

  it("maps first-frame and reference media", () => {
    const body = buildCreateTaskBody(
      input({
        prompt: "Subtle parallax over this screenshot",
        media: [{ type: "first_frame", url: "https://example.com/poster.webp" }],
      }),
      CONFIG,
    );
    expect(body.input).toMatchObject({ media: [{ type: "first_frame", url: "https://example.com/poster.webp" }] });
  });

  it("rejects bad durations and empty input", () => {
    expect(() => buildCreateTaskBody(input({ duration: 1 }), CONFIG)).toThrow(HappyWanError);
    expect(() => buildCreateTaskBody(input({ duration: 46 }), CONFIG)).toThrow(/duration/);
    expect(() => buildCreateTaskBody({ duration: 5 }, CONFIG)).toThrow(/prompt or at least one media/);
  });

  it("requires a reference video for edit and extend modes", () => {
    expect(() => buildCreateTaskBody(input({ referenceTaskType: "extend" }), CONFIG)).toThrow(/reference_video/);
  });
});

describe("HappyWan client", () => {
  it("creates an async task with the correct url, auth header and body", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, { output: { task_id: "task-1", task_status: "PENDING" }, request_id: "req-1" }),
    );
    const client = new HappyWanClient({ config: CONFIG, fetchImpl: fetchImpl as unknown as typeof fetch });
    const { taskId } = await client.createTask(input());

    expect(taskId).toBe("task-1");
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://ws-test.ap-southeast-1.maas.aliyuncs.com/api/v1/services/aigc/video-generation/video-synthesis");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
    expect((init.headers as Record<string, string>)["X-DashScope-Async"]).toBe("enable");
    const body = JSON.parse(String(init.body)) as { model: string; parameters: { resolution: string } };
    expect(body.model).toBe("happywan-prime");
    expect(body.parameters.resolution).toBe("720P");
  });

  it("parses a finished task including billing usage", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, {
        output: {
          task_id: "task-2",
          task_status: "SUCCEEDED",
          video_url: "https://example.com/out.mp4",
          usage: {
            video_count: 1,
            duration: 5,
            input_video_duration: 0,
            output_video_duration: 5,
            fps: 24,
            SR: 720,
            ratio: "9:16",
          },
        },
      }),
    );
    const client = new HappyWanClient({ config: CONFIG, fetchImpl: fetchImpl as unknown as typeof fetch });
    const task = await client.getTask("task-2");
    expect(task.status).toBe("SUCCEEDED");
    expect(task.videoUrl).toBe("https://example.com/out.mp4");
    expect(task.usage?.outputVideoSeconds).toBe(5);
    expect(task.usage?.fps).toBe(24);
  });

  it("polls through RUNNING until SUCCEEDED", async () => {
    const responses = [
      jsonResponse(200, { output: { task_id: "t", task_status: "RUNNING" } }),
      jsonResponse(200, { output: { task_id: "t", task_status: "PENDING" } }),
      jsonResponse(200, {
        output: {
          task_id: "t",
          task_status: "SUCCEEDED",
          video_url: "https://example.com/out.mp4",
          usage: { duration: 5, output_video_duration: 5 },
        },
      }),
    ];
    const fetchImpl = vi.fn(async () => responses.shift()!);
    const client = new HappyWanClient({ config: CONFIG, fetchImpl: fetchImpl as unknown as typeof fetch });
    const task = await client.waitForTask("t", { pollMs: 1, timeoutMs: 1_000 });
    expect(task.status).toBe("SUCCEEDED");
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it("throws with the provider error when a task fails", async () => {
    const fetchImpl = vi.fn(async () =>
      jsonResponse(200, {
        output: { task_id: "t", task_status: "FAILED", code: "DataInspectionFailed", message: "blocked content" },
      }),
    );
    const client = new HappyWanClient({ config: CONFIG, fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(client.waitForTask("t", { pollMs: 1 })).rejects.toThrow(/blocked content/);
  });

  it("retries throttling and then succeeds", async () => {
    const responses = [
      jsonResponse(429, { code: "Throttling", message: "slow down" }, { "retry-after": "0" }),
      jsonResponse(200, { output: { task_id: "after-retry", task_status: "PENDING" } }),
    ];
    const fetchImpl = vi.fn(async () => responses.shift()!);
    const client = new HappyWanClient({
      config: CONFIG,
      fetchImpl: fetchImpl as unknown as typeof fetch,
      maxRetries: 2,
      retryDelayMs: 1,
    });
    await expect(client.createTask(input())).resolves.toEqual({ taskId: "after-retry" });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("does not retry validation errors", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(400, { code: "InvalidParameter", message: "bad prompt" }));
    const client = new HappyWanClient({ config: CONFIG, fetchImpl: fetchImpl as unknown as typeof fetch });
    await expect(client.createTask(input())).rejects.toThrow(/InvalidParameter|bad prompt/);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("computes the cost from the usage the API reports", async () => {
    const responses = [
      jsonResponse(200, { output: { task_id: "t", task_status: "PENDING" } }),
      jsonResponse(200, {
        output: {
          task_id: "t",
          task_status: "SUCCEEDED",
          video_url: "https://example.com/out.mp4",
          usage: { duration: 5, output_video_duration: 5, input_video_duration: 0 },
        },
      }),
    ];
    const fetchImpl = vi.fn(async () => responses.shift()!);
    const client = new HappyWanClient({ config: CONFIG, fetchImpl: fetchImpl as unknown as typeof fetch });
    const result = await client.generateVideo(input({ model: "happywan" }));
    expect(result.costUsd).toBe(0.5);
    expect(result.model).toBe("happywan");
  });

  it("refuses auto duration in batch generation", async () => {
    const client = new HappyWanClient({ config: CONFIG, fetchImpl: vi.fn() as unknown as typeof fetch });
    await expect(client.generateVideo(input({ duration: -1 }))).rejects.toThrow(/explicit duration/);
  });
});
