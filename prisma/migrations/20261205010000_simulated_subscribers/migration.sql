ALTER TABLE bot_users ADD COLUMN is_simulated BOOLEAN NOT NULL DEFAULT false;
UPDATE bot_users SET is_simulated = true
WHERE telegram_id = 2000000000 AND username = 'studio_test' AND first_name = 'Tester';
