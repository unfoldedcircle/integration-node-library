/**
 * Integration driver API definitions for Unfolded Circle Remote devices.
 *
 * @copyright (c) 2024 by Unfolded Circle ApS.
 * @license Apache License 2.0, see LICENSE for more details.
 */

// Define device states
export enum DeviceStates {
  Connected = "CONNECTED",
  Connecting = "CONNECTING",
  Disconnected = "DISCONNECTED",
  Error = "ERROR"
}

// Define status codes
export enum StatusCodes {
  Ok = 200,
  BadRequest = 400,
  Unauthorized = 401,
  NotFound = 404,
  Timeout = 408,
  Conflict = 409,
  ServerError = 500,
  NotImplemented = 501,
  ServiceUnavailable = 503
}

// Define request/response messages
// FIXME properly define request, response and event messages according to Integration-API specs!
export enum Messages {
  Authentication = "authentication",
  GetDriverVersion = "get_driver_version",
  GetDeviceState = "get_device_state",
  GetAvailableEntities = "get_available_entities",
  GetEntityStates = "get_entity_states",
  SubscribeEvents = "subscribe_events",
  UnsubscribeEvents = "unsubscribe_events",
  EntityCommand = "entity_command",
  GetDriverMetadata = "get_driver_metadata",
  SetupDriver = "setup_driver",
  SetDriverUserData = "set_driver_user_data",
  BrowseMedia = "browse_media",
  SearchMedia = "search_media",
  GetVersion = "get_version",
  GetSupportedEntityTypes = "get_supported_entity_types"
}

// Define event messages
export enum MsgEvents {
  Connect = "connect",
  Disconnect = "disconnect",
  EnterStandby = "enter_standby",
  ExitStandby = "exit_standby",
  DriverVersion = "driver_version",
  Version = "version",
  SupportedEntityTypes = "supported_entity_types",
  DeviceState = "device_state",
  AvailableEntities = "available_entities",
  EntityStates = "entity_states",
  EntityChange = "entity_change",
  EntityAvailable = "entity_available",
  EntityRemoved = "entity_removed",
  DriverMetadata = "driver_metadata",
  MediaBrowse = "media_browse",
  MediaSearch = "media_search",
  DriverSetupChange = "driver_setup_change",
  AbortDriverSetup = "abort_driver_setup",
  GenerateOauth2AuthUrl = "generate_oauth2_auth_url",
  Oauth2AuthUrl = "oauth2_auth_url",
  CreateOauth2Cfg = "create_oauth2_cfg",
  GetOauth2Token = "get_oauth2_token",
  Oauth2Token = "oauth2_token",
  DeleteOauth2Token = "delete_oauth2_token",
  Oauth2Authorization = "oauth2_authorization",
  Oauth2Refreshed = "oauth2_refreshed"
}

export enum Events {
  EntityAttributesUpdated = "entity_attributes_updated",
  EntityAvailable = "entity_available",
  EntityRemoved = "entity_removed",
  SubscribeEntities = "subscribe_entities",
  UnsubscribeEntities = "unsubscribe_entities",
  SetupDriver = "setup_driver",
  SetupDriverUserData = "setup_driver_user_data",
  SetupDriverUserConfirmation = "setup_driver_user_confirmation",
  SetupDriverAbort = "setup_driver_abort",
  Connect = "connect",
  Disconnect = "disconnect",
  EnterStandby = "enter_standby",
  ExitStandby = "exit_standby",
  Oauth2Authorization = "oauth2_authorization",
  Oauth2Refreshed = "oauth2_refreshed"
}

// Define event categories
export enum EventCategory {
  Device = "DEVICE",
  Entity = "ENTITY"
}

/**
 * More detailed error reason for a `state: ERROR` condition, and for rejected user input with `InvalidInput`.
 *
 * ⚠️ `DriverUnavailable`, `InvalidInput`, `Aborted`, `AlreadyConfigured` and `NotSupported` require a Remote reporting
 * API version `0.55.1` or newer. An older Remote drops the whole message if it contains one of these codes: only
 * send them if the version returned by `IntegrationAPI.getRemoteVersion()` is new enough.
 *
 * A driver requiring these codes should declare `min_core_api: "0.55.1"` or newer in its driver metadata. This is not
 * yet checked at the moment, but a future release of the Remote core or this library will check it and refuse the
 * connection.
 */
export enum IntegrationSetupError {
  /** No further error information available. */
  None = "NONE",
  /** The device or service to set up could not be found. */
  NotFound = "NOT_FOUND",
  /** The device or service could not be reached. */
  ConnectionRefused = "CONNECTION_REFUSED",
  /** The device or service rejected the credentials or the pairing. */
  AuthorizationError = "AUTHORIZATION_ERROR",
  /** An operation against the device or service timed out. */
  Timeout = "TIMEOUT",
  /** The integration driver is not running or not connected. Set by the Remote. Requires API version `0.55.1`. */
  DriverUnavailable = "DRIVER_UNAVAILABLE",
  /**
   * The data provided by the user was rejected. Use it with {@link RequestUserInput} to let the user correct the input
   * without starting over. Requires API version `0.55.1`.
   */
  InvalidInput = "INVALID_INPUT",
  /** The setup was stopped by a client. Set by the Remote. Requires API version `0.55.1`. */
  Aborted = "ABORTED",
  /**
   * An integration instance already exists and no reconfiguration was requested. Requires API version `0.55.1`.
   */
  AlreadyConfigured = "ALREADY_CONFIGURED",
  /**
   * The driver does not support the requested operation, e.g. reconfiguration. Requires API version `0.55.1`.
   */
  NotSupported = "NOT_SUPPORTED",
  /** Any other error. Use an error message to say what happened. */
  Other = "OTHER"
}

/**
 * Driver setup request base class.
 */
export class SetupDriver {
  // Base class logic here
}

/**
 * Start driver setup.
 *
 * If a driver includes a `setup_data_schema` object in its driver metadata, it enables the dynamic
 * driver setup process.
 *
 * The `reconfigure` flag indicates if the user wants to reconfigure an already configured driver in the Remote.
 * It's up to the driver on how to handle a reconfiguration request and run a different logic. For example, this
 * allows to show an options screen to change certain values, or present the option to modify, add or delete
 * provided device entities.
 *
 * The `setupData` parameter holds the user input result of a SettingsPage as key values.
 * - key: id of the field
 * - value: entered user value as string. This is either the entered text or number, selected checkbox state or the
 *          selected dropdown item id.
 *
 * ⚠️ Non-native string values as numbers or booleans are represented as string values!
 *
 * The optional `language` parameter is the language of the user interface driving the setup, e.g. `en` or `de_CH`.
 * A driver should return its page texts and error messages in this language, and may add `en` as a fallback.
 * A Remote reporting an API version below `0.55.1` may not send it.
 *
 * The integration driver has to respond with one of the following action objects:
 * - `RequestUserInput`: request a user input
 * - `RequestUserConfirmation`: request a user confirmation
 * - `SetupComplete` finishes the setup process and the UC Remote creates an integration instance.
 * - `SetupError` aborts the setup process.
 */
export class DriverSetupRequest extends SetupDriver {
  reconfigure: boolean;
  setupData: { [key: string]: string };
  language?: string;

  constructor(reconfigure: boolean, setupData: { [key: string]: string }, language?: string) {
    super();
    this.reconfigure = reconfigure;
    this.setupData = setupData;
    this.language = language;
  }
}

/**
 * Provide requested driver setup data to the integration driver in a setup process.
 */
export class UserDataResponse extends SetupDriver {
  inputValues: { [key: string]: string };

  constructor(inputValues: { [key: string]: string }) {
    super();
    this.inputValues = inputValues;
  }
}

/**
 * Provide user confirmation response to the integration driver in a setup process.
 */
export class UserConfirmationResponse extends SetupDriver {
  confirm: boolean;

  constructor(confirm: boolean) {
    super();
    this.confirm = confirm;
  }
}

/**
 * Abort notification.
 */
export class AbortDriverSetup extends SetupDriver {
  error: string;

  constructor(error: string) {
    super();
    this.error = error;
  }
}

/**
 * Setup action response base class.
 */
export class SetupAction {
  // Base class logic here
}

/**
 * Setup action to request user input.
 *
 * To let the user correct rejected input, return the input page again with the `IntegrationSetupError.InvalidInput`
 * error and an optional error message. The Remote shows the message with the page and the setup continues.
 *
 * ⚠️ `error` and `errorMessage` require a Remote reporting API version `0.55.1` or newer. An older Remote drops the whole
 * message if it contains one of the new error codes, and ends the setup with any other error code. See
 * {@link IntegrationSetupError} about checking the version and `min_core_api`.
 *
 * All text strings are either a simple string, which will be mapped to English, or a Map / Object containing multiple language strings.
 * @param {string | Map<string, string>|Object.<string, string>} title Title of the request screen.
 * @param {Array<object>} settings Array of input field definition objects. See Integration-API specification.
 * @param {IntegrationSetupError} error Optional error to show with the page. The API only defines `InvalidInput` for this, which is also the default if only `errorMessage` is set.
 * @param {string | Map<string, string>|Object.<string, string>} errorMessage Optional error message for the user. Plain text, at most 20 languages with 500 characters each.
 */
export class RequestUserInput extends SetupAction {
  title: string | Map<string, string> | { [key: string]: string };
  settings: Array<{ [key: string]: object | string }>;
  error?: IntegrationSetupError;
  errorMessage?: string | Map<string, string> | { [key: string]: string };

  constructor(
    title: string | Map<string, string> | { [key: string]: string },
    settings: Array<{ [key: string]: object | string }>,
    error?: IntegrationSetupError,
    errorMessage?: string | Map<string, string> | { [key: string]: string }
  ) {
    super();
    this.title = title;
    this.settings = settings;
    this.error = error;
    this.errorMessage = errorMessage;
  }
}

/**
 * Setup action to request a user confirmation.
 * Create a new user confirmation request.
 * All text strings are either a simple string, which will be mapped to English, or a Map / Object containing multiple language strings.
 * @param {string | Map<string, string>|Object.<string, string>} title Confirmation page title of the request screen.
 * @param {string | Map<string, string>|Object.<string, string> | null} header Optional header text.
 * @param {string | null} image Optional base64 encoded image which will be shown between the header and footer texts.
 * @param {string | Map<string, string>|Object.<string, string> | null} footer Optional footer text.
 */
export class RequestUserConfirmation extends SetupAction {
  title: string | Map<string, string> | { [key: string]: string };
  header?: string | Map<string, string> | { [key: string]: string };
  image?: string;
  footer?: string | Map<string, string> | { [key: string]: string };

  constructor(
    title: string | Map<string, string> | { [key: string]: string },
    header?: string | Map<string, string> | { [key: string]: string },
    image?: string,
    footer?: string | Map<string, string> | { [key: string]: string }
  ) {
    super();
    this.title = title;
    this.header = header;
    this.image = image;
    this.footer = footer;
  }
}

/**
 * Setup action to abort setup process due to an error.
 *
 * ⚠️ The error message requires a Remote reporting API version `0.55.1` or newer, an older Remote ignores it. See
 * {@link IntegrationSetupError} for the error codes with the same requirement: an older Remote drops the whole message.
 *
 * @param {string} errorType The error reason, see {@link IntegrationSetupError}. Defaults to `Other`.
 * @param {string | Map<string, string>|Object.<string, string>} errorMessage Optional error message for the user. Either a simple string, which will be mapped to English, or a Map / Object containing multiple language strings. Plain text, at most 20 languages with 500 characters each.
 */
export class SetupError extends SetupAction {
  errorType: string;
  errorMessage?: string | Map<string, string> | { [key: string]: string };

  constructor(
    errorType: string = IntegrationSetupError.Other,
    errorMessage?: string | Map<string, string> | { [key: string]: string }
  ) {
    super();
    this.errorType = errorType;
    this.errorMessage = errorMessage;
  }
}

/**
 * Setup action to complete a successful setup process.
 */
export class SetupComplete extends SetupAction {
  // Marks setup as complete
}

export interface Developer {
  name?: string;
  url?: string;
  email?: string;
}

export interface DriverInfo {
  driver_id: string;
  name: Record<string, string>;
  driver_url?: string;
  port?: number;
  version: string;
  min_core_api?: string;
  icon?: string;
  description?: Record<string, string>;
  developer?: Developer;
  home_page?: string;
  setup_data_schema?: object;
  release_date?: string;
}

export interface Oauth2Token {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  token_type?: string;
}

/**
 * Remote version information returned by `get_version`.
 */
export interface RemoteVersionInfo {
  model?: string;
  device_name?: string;
  hostname?: string;
  address?: string;
  api?: string;
  core?: string;
  ui?: string;
  os?: string;
  integrations?: Record<string, string>;
}

/**
 * Raw, unvalidated paging input — e.g. from a parsed query string or request body.
 */
export interface PagingOptions {
  /**
   * Page number, 1-based.
   */
  page?: number;

  /**
   * Number of items returned per page.
   */
  limit?: number;
}

/**
 * Paging query parameters.
 *
 * All parameters are optional; defaults are applied if omitted.
 * Validates input on construction — throws RangeError on invalid values.
 */
export class Paging {
  private readonly _page: number | undefined;
  private readonly _limit: number | undefined;

  static readonly DEFAULT_PAGE = 1;
  static readonly DEFAULT_LIMIT = 10;
  // Note: this is more of a sanity check. The real limit is mostly 100 (see Core-API `limit` query parameter).
  static readonly MAX_LIMIT = 1000;

  /**
   * @param page  Page number, 1-based. Defaults to 1 if omitted.
   * @param limit Number of items per page. Max 100. Defaults to 10 if omitted.
   * @throws {RangeError} if page < 1 or limit is outside [1, 100].
   */
  constructor(page?: number, limit?: number) {
    if (page !== undefined && (page < 1 || !Number.isInteger(page))) {
      throw new RangeError(`Invalid page number: ${page}. Must be an integer >= 1.`);
    }
    if (limit !== undefined && (limit < 1 || limit > Paging.MAX_LIMIT || !Number.isInteger(limit))) {
      throw new RangeError(`Invalid limit: ${limit}. Must be an integer between 1 and ${Paging.MAX_LIMIT}.`);
    }
    this._page = page;
    this._limit = limit;
  }

  /** Page number, 1-based. */
  get page(): number {
    return this._page ?? Paging.DEFAULT_PAGE;
  }

  /** Number of items per page. */
  get limit(): number {
    return this._limit ?? Paging.DEFAULT_LIMIT;
  }

  /** Overall item start offset, 0-based. */
  get offset(): number {
    return this.limit * (this.page - 1);
  }

  /** Returns a default Paging instance (page=1, limit=10). */
  static default(): Paging {
    return new Paging();
  }

  /** Construct from a raw, unvalidated options object (e.g. from a request body). */
  static fromOptions(options: PagingOptions = {}): Paging {
    return new Paging(options.page, options.limit);
  }
}

/**
 * Pagination metadata returned by the client.
 */
export class Pagination {
  readonly page: number;
  readonly limit: number;
  readonly count?: number;

  /**
   * @param page  Current page number, 1-based. Must correspond to the requested page.
   * @param limit Number of items returned in this page (1–100).
   * @param count Optional if known: Total number of available items across all pages.
   * @throws {RangeError} if any parameter violates its constraints.
   */
  constructor(page: number, limit: number, count?: number) {
    if (!Number.isInteger(page) || page < 1) {
      throw new RangeError(`Pagination: page must be an integer >= 1, got ${page}`);
    }
    if (!Number.isInteger(limit) || limit < 0 || limit > Paging.MAX_LIMIT) {
      throw new RangeError(`Pagination: limit must be an integer between 0 and ${Paging.MAX_LIMIT}, got ${limit}`);
    }
    if (count && (!Number.isInteger(count) || count < 0)) {
      throw new RangeError(`Pagination: total must be a non-negative integer, got ${count}`);
    }

    this.page = page;
    this.limit = limit;
    this.count = count;
  }

  static empty(): Pagination {
    return new Pagination(1, 0, 0);
  }

  static fromPaging(paging: Paging, count?: number): Pagination {
    return new Pagination(paging.page, paging.limit, count);
  }
}
