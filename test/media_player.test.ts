import test from "ava";
import {
  MediaPlayer,
  MediaPlayerOptions,
  MediaPlayerFeatures,
  MediaPlayerStates,
  MediaPlayerAttributes,
  MediaPlayerCommands,
  GroupMember
} from "../lib/entities/media_player.js";
import { EntityType } from "../lib/entities/entity.js";

test("MediaPlayer constructor without parameter object creates default MediaPlayer class", (t) => {
  const entity = new MediaPlayer("test", "Test MediaPlayer");

  t.is(entity.id, "test");
  t.deepEqual(entity.name, { en: "Test MediaPlayer" });
  t.is(entity.entity_type, EntityType.MediaPlayer);
  t.is(entity.icon, undefined);
  t.is(entity.description, undefined);
  t.is(entity.device_id, undefined);
  t.deepEqual(entity.features, []);
  t.deepEqual(entity.attributes, { [MediaPlayerAttributes.State]: MediaPlayerStates.Unknown });
  t.is(entity.device_class, undefined);
  t.is(entity.options, undefined);
  t.is(entity.area, undefined);
  t.is(entity.hasCmdHandler, false);
});

test("MediaPlayer constructor with attributes object creates MediaPlayer class", (t) => {
  const entity = new MediaPlayer("test", "Test MediaPlayer", {
    attributes: { [MediaPlayerAttributes.State]: MediaPlayerStates.Paused }
  });

  t.is(entity.id, "test");
  t.deepEqual(entity.name, { en: "Test MediaPlayer" });
  t.is(entity.entity_type, EntityType.MediaPlayer);
  t.is(entity.device_id, undefined);
  t.deepEqual(entity.features, []);
  t.deepEqual(entity.attributes, { [MediaPlayerAttributes.State]: MediaPlayerStates.Paused });
  t.is(entity.device_class, undefined);
  t.is(entity.options, undefined);
  t.is(entity.area, undefined);
  t.is(entity.hasCmdHandler, false);
});

test("MediaPlayer constructor with parameter object", (t) => {
  const options: Partial<Record<MediaPlayerOptions, number>> = {
    [MediaPlayerOptions.VolumeSteps]: 10
  };

  const attributes: Partial<Record<MediaPlayerAttributes, MediaPlayerStates | number>> = {
    [MediaPlayerAttributes.State]: MediaPlayerStates.Unavailable,
    [MediaPlayerAttributes.Volume]: 22
  };

  const entity = new MediaPlayer("test", "Test MediaPlayer", {
    icon: "uc:star",
    description: "unit test",
    features: [MediaPlayerFeatures.Menu],
    attributes,
    options,
    area: "Test lab"
  });

  t.is(entity.id, "test");
  t.deepEqual(entity.name, { en: "Test MediaPlayer" });
  t.is(entity.entity_type, EntityType.MediaPlayer);
  t.is(entity.icon, "uc:star");
  t.deepEqual(entity.description, { en: "unit test" });
  t.is(entity.device_id, undefined);
  t.deepEqual(entity.features, ["menu"]);
  t.deepEqual(entity.attributes, { state: "UNAVAILABLE", volume: 22 });
  t.is(entity.device_class, undefined);
  t.deepEqual(entity.options, { volume_steps: 10 });
  t.is(entity.area, "Test lab");
  t.is(entity.hasCmdHandler, false);
});

test("MediaPlayer constructor with Object attributes", (t) => {
  const defaultAttributes: Partial<Record<MediaPlayerAttributes, number | boolean>> = {
    [MediaPlayerAttributes.Shuffle]: false,
    [MediaPlayerAttributes.Muted]: false,
    [MediaPlayerAttributes.Volume]: 25
  };

  const entity = new MediaPlayer("test", "Test MediaPlayer", {
    attributes: defaultAttributes
  });

  t.is(entity.id, "test");
  t.deepEqual(entity.name, { en: "Test MediaPlayer" });
  t.is(entity.entity_type, EntityType.MediaPlayer);
  t.deepEqual(entity.attributes, { shuffle: false, muted: false, volume: 25 });
});

test("MediaPlayer constructor with language text description", (t) => {
  const entity = new MediaPlayer("test", "Test", {
    description: { en: "unit test", de: "Unit Test" }
  });

  t.is(entity.id, "test");
  t.deepEqual(entity.description, { en: "unit test", de: "Unit Test" });
});

test("MediaPlayer speaker group names", (t) => {
  t.is<string, string>(MediaPlayerFeatures.Grouping, "grouping");
  t.is<string, string>(MediaPlayerAttributes.GroupMembers, "group_members");
  t.is<string, string>(MediaPlayerAttributes.GroupCandidates, "group_candidates");
  t.is<string, string>(MediaPlayerCommands.Join, "join");
  t.is<string, string>(MediaPlayerCommands.Unjoin, "unjoin");
  t.is<string, string>(MediaPlayerCommands.SetGroup, "set_group");
});

test("MediaPlayer playback transfer names", (t) => {
  t.is<string, string>(MediaPlayerFeatures.TransferPlayback, "transfer_playback");
  t.is<string, string>(MediaPlayerAttributes.TransferSources, "transfer_sources");
  t.is<string, string>(MediaPlayerCommands.TransferPlayback, "transfer_playback");
});

test("MediaPlayer group volume names", (t) => {
  t.is<string, string>(MediaPlayerFeatures.GroupVolume, "group_volume");
  t.is<string, string>(MediaPlayerFeatures.GroupMute, "group_mute");
  t.is<string, string>(MediaPlayerAttributes.GroupVolume, "group_volume");
  t.is<string, string>(MediaPlayerAttributes.GroupMuted, "group_muted");
  t.is<string, string>(MediaPlayerCommands.GroupVolume, "group_volume");
  t.is<string, string>(MediaPlayerCommands.GroupVolumeUp, "group_volume_up");
  t.is<string, string>(MediaPlayerCommands.GroupVolumeDown, "group_volume_down");
  t.is<string, string>(MediaPlayerCommands.GroupMuteToggle, "group_mute_toggle");
  t.is<string, string>(MediaPlayerCommands.GroupMute, "group_mute");
  t.is<string, string>(MediaPlayerCommands.GroupUnmute, "group_unmute");
});

test("MediaPlayer with group attributes", (t) => {
  const members: GroupMember[] = [
    { entity_id: "media_player.living_room", name: "Living room" },
    { entity_id: "media_player.kitchen", fixed: true }
  ];
  const candidates: GroupMember[] = [{ entity_id: "media_player.bedroom", name: "Bedroom" }];

  const entity = new MediaPlayer("media_player.living_room", "Living room", {
    features: [MediaPlayerFeatures.Grouping],
    attributes: {
      [MediaPlayerAttributes.GroupMembers]: members,
      [MediaPlayerAttributes.GroupCandidates]: candidates,
      [MediaPlayerAttributes.GroupVolume]: 40,
      [MediaPlayerAttributes.GroupMuted]: false
    }
  });

  t.deepEqual(entity.features, ["grouping"]);
  t.deepEqual(JSON.parse(JSON.stringify(entity.attributes)), {
    group_members: [
      { entity_id: "media_player.living_room", name: "Living room" },
      { entity_id: "media_player.kitchen", fixed: true }
    ],
    group_candidates: [{ entity_id: "media_player.bedroom", name: "Bedroom" }],
    group_volume: 40,
    group_muted: false
  });
});
