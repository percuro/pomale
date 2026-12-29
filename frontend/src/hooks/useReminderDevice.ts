import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import {
  browserEnvironment,
  disablePush,
  enablePush,
  localSubscription,
  pushState,
  pushSupport,
  registerSubscription,
} from '../lib/push';
import { PUSH_DEVICES_KEY, usePushConfig, usePushDevices } from './usePush';

function currentPermission(): NotificationPermission | null {
  return typeof Notification === 'undefined' ? null : Notification.permission;
}

/** Whether this device gets reminders, turning them on and off, and every device that gets them. */
export function useReminderDevice() {
  const queryClient = useQueryClient();
  const config = usePushConfig();
  const enabled = config.data?.enabled === true;
  const devices = usePushDevices(enabled);
  const [support] = useState(() => pushSupport(browserEnvironment()));
  const [permission, setPermission] = useState(currentPermission);
  // This device's entry on the server; null = reminders are off here
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [checked, setChecked] = useState(support !== 'supported');
  const refresh = () => queryClient.invalidateQueries({ queryKey: PUSH_DEVICES_KEY });

  useEffect(() => {
    if (!enabled || support !== 'supported') return;
    let cancelled = false;
    // An existing subscription is registered again: it heals the server's list and tells
    // which entry is this device
    (async () => {
      try {
        const subscription = await localSubscription();
        if (subscription && currentPermission() === 'granted') {
          const device = await registerSubscription(subscription);
          if (!cancelled) setCurrentId(device.id);
          await queryClient.invalidateQueries({ queryKey: PUSH_DEVICES_KEY });
        }
      } catch {
        // Shown as "off"; turning it on again repairs it
      } finally {
        if (!cancelled) setChecked(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, support, queryClient]);

  const turnOn = useMutation({
    mutationFn: () => enablePush(config.data?.public_key ?? ''),
    onSuccess: (device) => {
      setCurrentId(device.id);
      setPermission(currentPermission());
      void refresh();
    },
    onError: () => setPermission(currentPermission()),
  });
  const turnOff = useMutation({
    mutationFn: () => disablePush(currentId),
    onSuccess: () => {
      setCurrentId(null);
      void refresh();
    },
  });
  const test = useMutation({
    mutationFn: (id: number) => apiFetch<void>(`/v1/push/subscriptions/${id}/test`, { method: 'POST' }),
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (id: number) =>
      id === currentId ? disablePush(id) : apiFetch<void>(`/v1/push/subscriptions/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      if (id === currentId) setCurrentId(null);
      void refresh();
    },
  });

  return {
    /** Off when the server has no key for it: then nothing about reminders is offered */
    enabled,
    /** False until this device's own state is known */
    checked,
    state: pushState(support, permission, currentId != null),
    currentId,
    devices: devices.data ?? [],
    /** The list is there: an empty one means that nothing rings */
    listed: devices.isSuccess,
    turnOn,
    turnOff,
    test,
    remove,
  };
}

export type ReminderDevice = ReturnType<typeof useReminderDevice>;
