/* eslint-disable @typescript-eslint/no-explicit-any */
import { defaultSettings, SoundType } from "../../types/settings";

export interface Migration {
  version: number;
  migrate: (settings: any) => any;
}

const soundTypeMap: Record<string, SoundType> = {
  NONE: SoundType.None,
  GONG: SoundType.Chime,
  SCIFI: SoundType.Chime,
  BLOOP: SoundType.Wood,
  PING: SoundType.Wood,
  BLIP: SoundType.Tide,
};

export const migrations: Migration[] = [
  {
    version: 1,
    migrate: (settings: any) => {
      // Working hours migration
      if (
        settings.workingHoursMonday &&
        typeof settings.workingHoursMonday === "boolean"
      ) {
        console.log("Migrating working hours settings to new format");

        const oldToNew = (from: Date, to: Date) => ({
          fromMinutes: from.getHours() * 60 + from.getMinutes(),
          toMinutes: to.getHours() * 60 + to.getMinutes(),
        });

        const defaultRange = oldToNew(
          new Date(settings.workingHoursFrom),
          new Date(settings.workingHoursTo),
        );

        [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
          "Sunday",
        ].forEach((day) => {
          const key = `workingHours${day}`;
          settings[key] = {
            enabled: settings[key],
            ranges: [defaultRange],
          };
        });

        delete settings.workingHoursFrom;
        delete settings.workingHoursTo;
      }
      return settings;
    },
  },
  {
    version: 2,
    migrate: (settings: any) => {
      // Date to seconds migration
      if (settings.breakFrequency && !settings.breakFrequencySeconds) {
        console.log("Migrating date-based settings to seconds");

        const extractSeconds = (dateValue: string | Date): number => {
          const date = new Date(dateValue);
          const hours = date.getHours();
          const minutes = date.getMinutes();
          const seconds = date.getSeconds();
          return hours * 3600 + minutes * 60 + seconds;
        };

        // Convert Date objects to seconds
        if (settings.breakFrequency) {
          settings.breakFrequencySeconds = extractSeconds(
            settings.breakFrequency,
          );
          delete settings.breakFrequency;
        }

        if (settings.breakLength) {
          settings.breakLengthSeconds = extractSeconds(settings.breakLength);
          delete settings.breakLength;
        }

        if (settings.postponeLength) {
          settings.postponeLengthSeconds = extractSeconds(
            settings.postponeLength,
          );
          delete settings.postponeLength;
        }

        if (settings.idleResetLength) {
          settings.idleResetLengthSeconds = extractSeconds(
            settings.idleResetLength,
          );
          delete settings.idleResetLength;
        }
      }
      return settings;
    },
  },
  {
    version: 3,
    migrate: (settings: any) => {
      // Unwind: fresh opinionated defaults, carrying only durable prefs.
      const migrated: any = { ...defaultSettings };
      if (typeof settings.autoLaunch === "boolean") {
        migrated.autoLaunch = settings.autoLaunch;
      }
      if (typeof settings.breaksEnabled === "boolean") {
        migrated.breaksEnabled = settings.breaksEnabled;
      }
      if (typeof settings.breakSoundVolume === "number") {
        migrated.breakSoundVolume = settings.breakSoundVolume;
      }
      if (typeof settings.soundType === "string") {
        migrated.soundType =
          soundTypeMap[settings.soundType] ?? defaultSettings.soundType;
      }
      return migrated;
    },
  },
];
