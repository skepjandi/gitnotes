import React, { useMemo, useCallback } from 'react';
import { Alert, View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';
import { useTodos } from '../../contexts/TodoContext';
import { Todo } from '../../models/Todo';
import { Ionicons } from '@expo/vector-icons';

type ColumnKey = 'todo' | 'in-progress' | 'done';

const COLUMNS: { key: ColumnKey; labelKey: string; color: string }[] = [
  { key: 'todo', labelKey: 'todos.board.todo', color: '#FF9500' },
  { key: 'in-progress', labelKey: 'todos.board.inProgress', color: '#007AFF' },
  { key: 'done', labelKey: 'todos.board.done', color: '#34C759' },
];

function deriveStatus(todo: Todo): ColumnKey {
  if (todo.completed) return 'done';
  return todo.status === 'in-progress' ? 'in-progress' : 'todo';
}

interface KanbanColumnProps {
  column: (typeof COLUMNS)[0];
  todos: Todo[];
  bottomInset: number;
  onPress: (todo: Todo) => void;
  onMove: (todo: Todo) => void;
}

function KanbanColumn({ column, todos, bottomInset, onPress, onMove }: KanbanColumnProps) {
  const { colors } = useTheme();
  const { t } = useTranslation();

  return (
    <View testID={`todo-board.column.${column.key}`} style={{ width: 280, marginRight: 12 }}>
      <View
        style={{
          backgroundColor: column.color + '20',
          borderRadius: 8,
          padding: 8,
          marginBottom: 8,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: column.color, marginRight: 8 }} />
        <Text style={{ fontWeight: '600', color: colors.text }}>{t(column.labelKey)}</Text>
        <Text style={{ marginLeft: 'auto', color: colors.textSecondary, fontSize: 12 }}>{todos.length}</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomInset }}>
        {todos.map((todo) => (
          <View
            key={todo.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.surface,
              borderRadius: 8,
              marginBottom: 8,
              borderWidth: 1,
              borderColor: colors.border,
            }}
          >
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => onPress(todo)}
              onLongPress={() => onMove(todo)}
              style={{ flex: 1, padding: 12 }}
            >
              <Text style={{ color: colors.text }} numberOfLines={2}>
                {todo.text}
              </Text>
              {todo.dueDate && (
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>
                  {t('todos.board.due', { date: new Date(todo.dueDate).toLocaleDateString() })}
                </Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              testID="todo-board.button.move"
              accessibilityRole="button"
              accessibilityLabel={t('todos.board.moveA11y', { text: todo.text })}
              onPress={() => onMove(todo)}
              style={{ padding: 12 }}
            >
              <Ionicons name="swap-horizontal" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

interface KanbanBoardProps {
  todos: Todo[];
  bottomInset: number;
  onSelect: (todo: Todo) => void;
}

export default function KanbanBoard({ todos, bottomInset, onSelect }: KanbanBoardProps) {
  const { updateTodo } = useTodos();
  const { t } = useTranslation();

  const todosByColumn = useMemo(() => {
    const map: Record<ColumnKey, Todo[]> = { todo: [], 'in-progress': [], done: [] };
    for (const todo of todos) map[deriveStatus(todo)].push(todo);
    return map;
  }, [todos]);

  const chooseColumn = useCallback(
    (todo: Todo) => {
      const current = deriveStatus(todo);
      Alert.alert(t('todos.board.moveTo'), todo.text, [
        ...COLUMNS.filter((column) => column.key !== current).map((column) => ({
          text: t(column.labelKey),
          onPress: () => {
            void updateTodo({ id: todo.id, status: column.key, completed: column.key === 'done' });
          },
        })),
        { text: t('common.cancel'), style: 'cancel' as const },
      ]);
    },
    [t, updateTodo],
  );

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
      {COLUMNS.map((column) => (
        <KanbanColumn
          key={column.key}
          column={column}
          todos={todosByColumn[column.key]}
          bottomInset={bottomInset}
          onPress={onSelect}
          onMove={chooseColumn}
        />
      ))}
    </ScrollView>
  );
}
