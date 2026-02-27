INSERT INTO cocktails (name, description, image_path, enabled)
VALUES
  ('Mojito', 'Minty and refreshing', '/assets/sample-mojito.svg', 1),
  ('Pineapple Fizz', 'Tropical sparkle', '/assets/sample-pineapple.svg', 1),
  ('Berry Splash', 'Sweet and bright', '/assets/sample-berry.svg', 1);

INSERT INTO ingredients (name) VALUES
  ('Rum'),
  ('Soda'),
  ('Pineapple'),
  ('Lime'),
  ('Vodka'),
  ('Berry Mix');

INSERT INTO pumps (name, gpio_pin) VALUES
  ('Pump 1', 17),
  ('Pump 2', 18),
  ('Pump 3', 27),
  ('Pump 4', 22),
  ('Pump 5', 23),
  ('Pump 6', 24);

INSERT INTO cocktail_steps (cocktail_id, step_index, ingredient_id, pump_id, amount_ml, duration_ms, note)
VALUES
  (1, 0, 1, 1, 40, 1200, 'Base spirit'),
  (1, 1, 2, 2, 120, 2000, 'Top with soda'),
  (2, 0, 3, 3, 90, 1600, 'Pineapple juice'),
  (2, 1, 4, 4, 20, 900, 'Add citrus'),
  (3, 0, 5, 5, 45, 1400, 'Vodka pour'),
  (3, 1, 6, 6, 80, 1500, 'Berry mix');
