USE rhu_sanisidro;

-- Synthetic demo content only. Never seed real patient data or a known admin password.
INSERT INTO health_resources (title, description, content, category, is_published)
SELECT 'Pregnancy nutrition basics', 'A short guide to balanced meals and prenatal nutrition.', 'Choose a variety of nourishing foods and discuss supplements and dietary concerns with your qualified healthcare provider.', 'Nutrition', 1
WHERE NOT EXISTS (SELECT 1 FROM health_resources WHERE title = 'Pregnancy nutrition basics');

INSERT INTO health_resources (title, description, content, category, is_published)
SELECT 'Preparing for prenatal visits', 'Simple ways to prepare for your next clinic visit.', 'Bring your questions, current medicines list, and any relevant records. Your care team can help with individual concerns.', 'Prenatal care', 1
WHERE NOT EXISTS (SELECT 1 FROM health_resources WHERE title = 'Preparing for prenatal visits');

INSERT INTO health_tips (title, content, is_active)
SELECT 'Water breaks', 'Keep water nearby and ask your care provider about your personal hydration needs.', 1
WHERE NOT EXISTS (SELECT 1 FROM health_tips WHERE title = 'Water breaks');

INSERT INTO health_immunizations (vaccine, recommended_week, purpose, is_active)
SELECT 'Provider-guided immunization review', 'Discuss at a prenatal visit', 'Ask a licensed healthcare provider which immunizations are appropriate for you.', 1
WHERE NOT EXISTS (SELECT 1 FROM health_immunizations WHERE vaccine = 'Provider-guided immunization review');

INSERT INTO faqs (question, answer, sort_order, is_published)
SELECT 'How do I request an appointment?', 'Sign in to your patient account, choose an available date and time, and submit your request. The clinic will confirm it.', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM faqs WHERE question = 'How do I request an appointment?');

INSERT IGNORE INTO clinic_settings (setting_key, setting_value) VALUES
('hotline', 'Contact the RHU to confirm'),
('emergency', 'For emergencies, contact local emergency services'),
('email', 'clinic@example.invalid'),
('address', 'RHU San Isidro'),
('hours', 'Contact the clinic for current office hours');

-- Create the first administrator interactively with api/create_admin.py. This seed intentionally contains no default credentials.
