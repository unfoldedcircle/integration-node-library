import test from "ava";
import WebSocket from "ws";
import {
  IntegrationAPI,
  DriverSetupRequest,
  Events,
  IntegrationSetupError,
  Messages,
  MsgEvents,
  RequestUserInput,
  SetupAction,
  SetupComplete,
  SetupDriver,
  SetupError,
  UserDataResponse,
  WsHandle
} from "../index.js";

type Message = Record<string, unknown>;

/**
 * Create a test IntegrationAPI server and connect a client, which collects all received `driver_setup_change` events.
 */
async function setup(port: number, setupHandler?: (msg: SetupDriver) => Promise<SetupAction>) {
  process.env.UC_DISABLE_MDNS_PUBLISH = "true";
  process.env.UC_INTEGRATION_INTERFACE = "127.0.0.1";
  const driver = new IntegrationAPI();
  driver.init(
    {
      driver_id: `test_setup_flow_driver_${port}`,
      version: "1.0.0",
      min_core_api: "0.55.1",
      name: { en: "Test Setup Flow Driver" },
      port
    },
    setupHandler
  );

  const ws = new WebSocket(`ws://127.0.0.1:${port}`);
  const events: Message[] = [];
  let notify: (() => void) | undefined;
  ws.on("message", (raw) => {
    const parsed = JSON.parse(raw.toString()) as Message;
    if (parsed.kind === "event" && parsed.msg === MsgEvents.DriverSetupChange) {
      events.push(parsed);
      notify?.();
    }
  });
  await new Promise<void>((resolve, reject) => {
    ws.once("open", () => resolve());
    ws.once("error", reject);
  });

  let reqId = 100;
  // Send a request and return the `msg_data` of the next `count` driver_setup_change events.
  const request = (msg: string, msgData: unknown, count: number): Promise<unknown[]> => {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Expected ${count} events, got ${events.length}`)), 2000);
      notify = () => {
        if (events.length >= count) {
          clearTimeout(timer);
          resolve(events.splice(0).map((event) => event.msg_data));
        }
      };
      ws.send(JSON.stringify({ kind: "req", id: reqId++, msg, msg_data: msgData }));
    });
  };

  const close = async () => {
    ws.close();
    await driver.close();
  };

  return { driver, request, close };
}

const progress = { event_type: "SETUP", state: "SETUP" };
const settings = [{ id: "pin", label: { en: "PIN" }, field: { text: { value: "" } } }];
const inputPage = { input: { title: { en: "Enter PIN" }, settings } };

const start = { msg: Messages.SetupDriver, msgData: { setup_data: {} } };
const userData = { msg: Messages.SetDriverUserData, msgData: { input_values: { pin: "1" } } };

const actions: { name: string; action: () => SetupAction; expected: object }[] = [
  {
    name: "SetupError without parameters",
    action: () => new SetupError(),
    expected: { event_type: "STOP", state: "ERROR", error: "OTHER" }
  },
  {
    name: "SetupError with error code only",
    action: () => new SetupError(IntegrationSetupError.NotFound),
    expected: { event_type: "STOP", state: "ERROR", error: "NOT_FOUND" }
  },
  {
    name: "SetupError with string message",
    action: () => new SetupError(IntegrationSetupError.ConnectionRefused, "Host unreachable"),
    expected: {
      event_type: "STOP",
      state: "ERROR",
      error: "CONNECTION_REFUSED",
      error_message: { en: "Host unreachable" }
    }
  },
  {
    name: "SetupError with message only",
    action: () => new SetupError(undefined, { en: "Failed", de: "Fehlgeschlagen" }),
    expected: {
      event_type: "STOP",
      state: "ERROR",
      error: "OTHER",
      error_message: { en: "Failed", de: "Fehlgeschlagen" }
    }
  },
  {
    name: "SetupError with empty message",
    action: () => new SetupError(IntegrationSetupError.NotSupported, ""),
    expected: { event_type: "STOP", state: "ERROR", error: "NOT_SUPPORTED" }
  },
  {
    name: "SetupError with empty Map message",
    action: () => new SetupError(IntegrationSetupError.NotFound, new Map()),
    expected: { event_type: "STOP", state: "ERROR", error: "NOT_FOUND" }
  },
  {
    name: "RequestUserInput with empty object message",
    action: () => new RequestUserInput("Enter PIN", settings, undefined, {}),
    expected: { event_type: "SETUP", state: "WAIT_USER_ACTION", require_user_action: inputPage }
  },
  {
    name: "RequestUserInput without error",
    action: () => new RequestUserInput("Enter PIN", settings),
    expected: { event_type: "SETUP", state: "WAIT_USER_ACTION", require_user_action: inputPage }
  },
  {
    name: "RequestUserInput with error code only",
    action: () => new RequestUserInput("Enter PIN", settings, IntegrationSetupError.InvalidInput),
    expected: {
      event_type: "SETUP",
      state: "WAIT_USER_ACTION",
      error: "INVALID_INPUT",
      require_user_action: inputPage
    }
  },
  {
    name: "RequestUserInput with error code and Map message",
    action: () =>
      new RequestUserInput(
        "Enter PIN",
        settings,
        IntegrationSetupError.InvalidInput,
        new Map([
          ["en", "Wrong PIN"],
          ["de", "Falscher PIN"]
        ])
      ),
    expected: {
      event_type: "SETUP",
      state: "WAIT_USER_ACTION",
      error: "INVALID_INPUT",
      error_message: { en: "Wrong PIN", de: "Falscher PIN" },
      require_user_action: inputPage
    }
  },
  {
    name: "RequestUserInput with message only defaults to INVALID_INPUT",
    action: () => new RequestUserInput("Enter PIN", settings, undefined, "Wrong PIN"),
    expected: {
      event_type: "SETUP",
      state: "WAIT_USER_ACTION",
      error: "INVALID_INPUT",
      error_message: { en: "Wrong PIN" },
      require_user_action: inputPage
    }
  }
];

test.serial("setup actions send the expected message for setup_driver and set_driver_user_data", async (t) => {
  let action: () => SetupAction = () => new SetupComplete();
  const { request, close } = await setup(19195, async () => action());
  try {
    for (const { name, action: testAction, expected } of actions) {
      action = testAction;
      // setup_driver only sends a progress event before a user action request
      const setupEvents = testAction() instanceof SetupError ? [expected] : [progress, expected];
      t.deepEqual(await request(start.msg, start.msgData, setupEvents.length), setupEvents, `setup_driver: ${name}`);
      t.deepEqual(
        await request(userData.msg, userData.msgData, 2),
        [progress, expected],
        `set_driver_user_data: ${name}`
      );
    }
  } finally {
    await close();
  }
});

test.serial("rejected user input can be corrected", async (t) => {
  const { request, close } = await setup(19196, async (msg) => {
    if (msg instanceof UserDataResponse) {
      return msg.inputValues.pin === "1234"
        ? new SetupComplete()
        : new RequestUserInput("Enter PIN", settings, IntegrationSetupError.InvalidInput, "Wrong PIN");
    }
    return new RequestUserInput("Enter PIN", settings);
  });
  try {
    await request(start.msg, start.msgData, 2);
    let events = await request(userData.msg, { input_values: { pin: "1" } }, 2);
    t.like(events[1], { state: "WAIT_USER_ACTION", error: "INVALID_INPUT", error_message: { en: "Wrong PIN" } });

    events = await request(userData.msg, { input_values: { pin: "1234" } }, 2);
    t.deepEqual(events[1], { event_type: "STOP", state: "OK" });
  } finally {
    await close();
  }
});

test.serial("exception in the setup handler sends an OTHER error without a message", async (t) => {
  const { request, close } = await setup(19197, async () => {
    throw new Error("internal details");
  });
  const expected = { event_type: "STOP", state: "ERROR", error: "OTHER" };
  try {
    t.deepEqual(await request(start.msg, start.msgData, 1), [expected]);
    t.deepEqual(await request(userData.msg, userData.msgData, 2), [progress, expected]);
  } finally {
    await close();
  }
});

test.serial("setup handler receives the optional user interface language", async (t) => {
  const requests: DriverSetupRequest[] = [];
  const { request, close } = await setup(19198, async (msg) => {
    requests.push(msg as DriverSetupRequest);
    return new SetupComplete();
  });
  try {
    await request(start.msg, { setup_data: { foo: "bar" }, reconfigure: true, language: "de_CH" }, 1);
    await request(start.msg, { setup_data: {} }, 1);

    t.is(requests[0].language, "de_CH");
    t.true(requests[0].reconfigure);
    t.deepEqual(requests[0].setupData, { foo: "bar" });
    t.is(requests[1].language, undefined);
    t.false(requests[1].reconfigure);
  } finally {
    await close();
  }
});

test.serial("driverSetupError and requestDriverSetupUserInput with the legacy events", async (t) => {
  const { driver, request, close } = await setup(19199);
  let respond: (wsHandle: WsHandle) => Promise<void> = async () => {};
  driver.on(Events.SetupDriver, (wsHandle: WsHandle) => respond(wsHandle));
  try {
    respond = (wsHandle) => driver.driverSetupError(wsHandle);
    t.deepEqual(await request(start.msg, start.msgData, 1), [{ event_type: "STOP", state: "ERROR", error: "OTHER" }]);

    respond = (wsHandle) =>
      driver.driverSetupError(wsHandle, IntegrationSetupError.AlreadyConfigured, new Map([["en", "Already set up"]]));
    t.deepEqual(await request(start.msg, start.msgData, 1), [
      { event_type: "STOP", state: "ERROR", error: "ALREADY_CONFIGURED", error_message: { en: "Already set up" } }
    ]);

    respond = (wsHandle) => driver.requestDriverSetupUserInput(wsHandle, "Enter PIN", settings);
    t.deepEqual(await request(start.msg, start.msgData, 1), [
      { event_type: "SETUP", state: "WAIT_USER_ACTION", require_user_action: inputPage }
    ]);

    respond = (wsHandle) =>
      driver.requestDriverSetupUserInput(wsHandle, "Enter PIN", settings, IntegrationSetupError.InvalidInput, {
        en: "Wrong PIN"
      });
    t.deepEqual(await request(start.msg, start.msgData, 1), [
      {
        event_type: "SETUP",
        state: "WAIT_USER_ACTION",
        error: "INVALID_INPUT",
        error_message: { en: "Wrong PIN" },
        require_user_action: inputPage
      }
    ]);
  } finally {
    await close();
  }
});
