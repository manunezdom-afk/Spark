-- El Método Feynman se agregó a la app, pero la base todavía rechazaba crear
-- sesiones con él. Solo amplía la lista de métodos permitidos.
alter table spark_learning_sessions
  drop constraint if exists spark_learning_sessions_engine_check;

alter table spark_learning_sessions
  add constraint spark_learning_sessions_engine_check
  check (engine in (
    'debugger',
    'devils_advocate',
    'roleplay',
    'bridge_builder',
    'socratic',
    'feynman',
    'test_alternativas',
    'test_desarrollo'
  ));
