import React, { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useTheme } from '../context/ThemeContext';
import { radius } from '../theme/radius';
import { Clock3 } from './icons';
import { Text } from './ui';

const pad = (n: number) => String(n).padStart(2, '0');

function toDate(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
}

export const formatHHMM = (hhmm: string) => toDate(hhmm).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/** Native time picker bound to a local "HH:MM" string. */
export function TimePickerField({ label, value, onChange }: { label: string; value: string; onChange: (hhmm: string) => void }) {
  const { colors, colorScheme } = useTheme();
  const [open, setOpen] = useState(false);
  const display = formatHHMM(value);

  const handleChange = (event: DateTimePickerEvent, date?: Date) => {
    // Android shows a modal dialog that closes itself; iOS renders inline.
    if (Platform.OS === 'android') setOpen(false);
    if (event.type === 'set' && date) onChange(`${pad(date.getHours())}:${pad(date.getMinutes())}`);
  };

  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text variant="smallStrong">{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${display}`}
        accessibilityHint="Opens a time picker"
        onPress={() => setOpen((o) => !o)}
        style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: open ? 2 : 1, borderColor: open ? colors.accent : colors.control, borderRadius: radius.control, paddingHorizontal: 14, backgroundColor: colors.surface }}
      >
        <Text variant="strong">{display}</Text>
        <Clock3 size={18} color={colors.mute} />
      </Pressable>
      {open && <DateTimePicker value={toDate(value)} mode="time" display={Platform.OS === 'ios' ? 'spinner' : 'default'} themeVariant={colorScheme} textColor={colors.ink} accentColor={colors.accent} onChange={handleChange} />}
    </View>
  );
}
