import test from "ava";
import WebSocket from "ws";
import {
  IntegrationAPI,
  Events,
  Messages,
  MsgEvents,
  MediaPlayer,
  BrowseOptions,
  BrowseResult,
  SearchOptions,
  SearchResult,
  Pagination,
  StatusCodes
} from "../index.js";

/**
 * Media-player entity with browse and search implementations controlled by the test.
 */
class TestMediaPlayer extends MediaPlayer {
  browseOptions?: BrowseOptions;
  searchOptions?: SearchOptions;
  browseImpl: (options: BrowseOptions) => Promise<StatusCodes | BrowseResult> = async (options) =>
    new BrowseResult(undefined, new Pagination(options.paging.page, options.paging.limit));
  searchImpl: (options: SearchOptions) => Promise<StatusCodes | SearchResult> = async (options) =>
    new SearchResult([], new Pagination(options.paging.page, options.paging.limit));

  async browse(options: BrowseOptions): Promise<StatusCodes | BrowseResult> {
    this.browseOptions = options;
    return this.browseImpl(options);
  }

  async search(options: SearchOptions): Promise<StatusCodes | SearchResult> {
    this.searchOptions = options;
    return this.searchImpl(options);
  }
}

/**
 * Create a test IntegrationAPI server with a configured media-player entity and connect a client.
 */
async function setup(port: number) {
  process.env.UC_DISABLE_MDNS_PUBLISH = "true";
  process.env.UC_INTEGRATION_INTERFACE = "127.0.0.1";
  const driver = new IntegrationAPI();
  driver.init({
    driver_id: `test_request_handling_driver_${port}`,
    version: "1.0.0",
    name: { en: "Test Request Handling Driver" },
    port
  });

  const entity = new TestMediaPlayer("player", "Player");
  driver.addAvailableEntity(entity);

  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const responses = new Map<number, (resp: Record<string, unknown>) => void>();
  ws.on("message", (raw) => {
    const parsed = JSON.parse(raw.toString()) as Record<string, unknown>;
    if (parsed.kind === "req" && parsed.msg === Messages.GetSupportedEntityTypes) {
      ws.send(
        JSON.stringify({
          kind: "resp",
          req_id: parsed.id,
          code: 200,
          msg: MsgEvents.SupportedEntityTypes,
          msg_data: ["media_player"]
        })
      );
    } else if (parsed.kind === "resp") {
      // only dispatch to a handler registered for this numeric request id
      const handler = typeof parsed.req_id === "number" ? responses.get(parsed.req_id) : undefined;
      if (typeof handler === "function") {
        handler(parsed);
      }
    }
  });
  await new Promise<void>((resolve, reject) => {
    ws.once("open", () => resolve());
    ws.once("error", reject);
  });

  let reqId = 100;
  const request = (msg: string, msgData?: unknown): Promise<Record<string, unknown>> => {
    const id = reqId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`No response for request ${id}: ${msg}`)), 2000);
      responses.set(id, (resp) => {
        clearTimeout(timer);
        resolve(resp);
      });
      ws.send(JSON.stringify({ kind: "req", id, msg, msg_data: msgData }));
    });
  };

  const sub = await request(Messages.SubscribeEvents, { entity_ids: ["player"] });
  if (sub.code !== 200) {
    throw new Error(`subscribe_events failed: ${sub.code}`);
  }

  const close = async () => {
    ws.close();
    await driver.close();
  };

  return { driver, entity, ws, request, close };
}

const invalidPaging = [{ page: 0, limit: 10 }, { page: 1, limit: 0 }, { page: 1, limit: 1001 }, { page: 1.5 }, null, 5];

test.serial("browse_media with invalid paging returns 400 and does not call the entity", async (t) => {
  const { entity, request, close } = await setup(19190);
  try {
    for (const paging of invalidPaging) {
      const resp = await request(Messages.BrowseMedia, { entity_id: "player", paging });
      t.is(resp.code, 400, `paging: ${JSON.stringify(paging)}`);
      t.is(entity.browseOptions, undefined);
    }

    const resp = await request(Messages.BrowseMedia, { entity_id: "player", paging: { page: 2, limit: 5 } });
    t.is(resp.code, 200);
    t.is(resp.msg, MsgEvents.MediaBrowse);
    t.is(entity.browseOptions?.paging.page, 2);
    t.is(entity.browseOptions?.paging.limit, 5);
  } finally {
    await close();
  }
});

test.serial("search_media with invalid paging returns 400 and does not call the entity", async (t) => {
  const { entity, request, close } = await setup(19191);
  try {
    for (const paging of invalidPaging) {
      const resp = await request(Messages.SearchMedia, { entity_id: "player", query: "foo", paging });
      t.is(resp.code, 400, `paging: ${JSON.stringify(paging)}`);
      t.is(entity.searchOptions, undefined);
    }

    const resp = await request(Messages.SearchMedia, { entity_id: "player", query: "foo" });
    t.is(resp.code, 200);
    t.is(resp.msg, MsgEvents.MediaSearch);
    t.is(entity.searchOptions?.paging.page, 1);
  } finally {
    await close();
  }
});

test.serial("entity command handler that throws or rejects returns an error response", async (t) => {
  const { entity, request, close } = await setup(19192);
  try {
    entity.setCmdHandler(() => {
      throw new Error("sync failure");
    });
    let resp = await request(Messages.EntityCommand, { entity_id: "player", cmd_id: "on" });
    t.is(resp.code, 500);
    t.is(resp.msg, "result");

    entity.setCmdHandler(async () => {
      throw new Error("async failure");
    });
    resp = await request(Messages.EntityCommand, { entity_id: "player", cmd_id: "on" });
    t.is(resp.code, 500);

    entity.setCmdHandler(async () => {
      throw new TypeError("invalid parameter");
    });
    resp = await request(Messages.EntityCommand, { entity_id: "player", cmd_id: "volume", params: { volume: "x" } });
    t.is(resp.code, 400);

    // driver must still be operational
    resp = await request(Messages.GetDeviceState);
    t.is(resp.code, 200);
  } finally {
    await close();
  }
});

test.serial("entity browse and search implementations that throw or reject return an error response", async (t) => {
  const { entity, request, close } = await setup(19193);
  try {
    entity.browseImpl = () => {
      throw new Error("sync browse failure");
    };
    let resp = await request(Messages.BrowseMedia, { entity_id: "player" });
    t.is(resp.code, 500);

    entity.browseImpl = async () => {
      throw new RangeError("invalid media id");
    };
    resp = await request(Messages.BrowseMedia, { entity_id: "player", media_id: "foo" });
    t.is(resp.code, 400);

    entity.searchImpl = async () => {
      throw new Error("async search failure");
    };
    resp = await request(Messages.SearchMedia, { entity_id: "player", query: "foo" });
    t.is(resp.code, 500);

    // driver must still be operational
    resp = await request(Messages.GetDeviceState);
    t.is(resp.code, 200);
  } finally {
    await close();
  }
});

test.serial("errors in event listeners are logged and do not terminate the driver", async (t) => {
  const { driver, ws, request, close } = await setup(19194);
  try {
    driver.on(Events.Connect, () => {
      throw new Error("listener failure");
    });
    ws.send(JSON.stringify({ kind: "event", msg: MsgEvents.Connect }));
    // malformed response and request messages
    ws.send(JSON.stringify({ kind: "resp", req_id: 999999, code: 200 }));
    ws.send("null");

    const resp = await request(Messages.GetDeviceState);
    t.is(resp.code, 200);
  } finally {
    await close();
  }
});
