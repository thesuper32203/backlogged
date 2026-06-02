-- Seed: 6 hand-crafted easy Python challenges.
-- Each CTE inserts the challenge row, then the solution row references it by id.

begin;

-- ────────────────────────────────────────────────────────
-- 1. count_vowels — missing 'u' in vowel set
-- ────────────────────────────────────────────────────────
WITH c AS (
  INSERT INTO public.challenges (
    title, description, expected_behavior,
    acceptance_criteria, constraints,
    language, file_name, broken_code, entry_function,
    difficulty, persona_name, persona_level, persona_channel, persona_message,
    test_cases, status
  ) VALUES (
    'count_vowels() misses words containing "u"',
    'The `count_vowels` function is supposed to count all vowels (a, e, i, o, u) in a string, but it consistently returns a lower count than expected for any word that contains the letter "u".',
    'count_vowels returns the correct total vowel count including ''u'' for any input string.',
    '["count_vowels(\"unique\") returns 4", "count_vowels(\"umbrella\") returns 3", "Strings with no vowels still return 0"]',
    '["Keep the function signature unchanged", "Keep the loop-based approach"]',
    'python', 'vowels.py',
$code1$def count_vowels(text):
    vowels = 'aeio'
    count = 0
    for char in text.lower():
        if char in vowels:
            count += 1
    return count
$code1$,
    'count_vowels', 'easy',
    'Sam Rivera', 'junior', '#python-help',
    'hey, my count_vowels function seems to be undercounting? like count_vowels("unique") gives me 2 but I expected 4. can anyone spot what''s wrong?',
    '[{"name": "unique has 4 vowels", "args": ["unique"], "expected": 4}, {"name": "umbrella has 3 vowels", "args": ["umbrella"], "expected": 3}, {"name": "no vowels returns 0", "args": ["bcdfg"], "expected": 0}, {"name": "hello has 2 vowels", "args": ["hello"], "expected": 2}]',
    'published'
  ) RETURNING id
)
INSERT INTO public.challenge_solutions (challenge_id, solution_code)
SELECT id,
$sol1$def count_vowels(text):
    vowels = 'aeiou'
    count = 0
    for char in text.lower():
        if char in vowels:
            count += 1
    return count
$sol1$
FROM c;

-- ────────────────────────────────────────────────────────
-- 2. is_palindrome — case-sensitive comparison
-- ────────────────────────────────────────────────────────
WITH c AS (
  INSERT INTO public.challenges (
    title, description, expected_behavior,
    acceptance_criteria, constraints,
    language, file_name, broken_code, entry_function,
    difficulty, persona_name, persona_level, persona_channel, persona_message,
    test_cases, status
  ) VALUES (
    'is_palindrome() fails on mixed-case strings',
    'The `is_palindrome` function works fine for all-lowercase input like "racecar", but returns `False` for the same word when any letter is capitalised — "Racecar" and "Madam" should both be palindromes.',
    'is_palindrome treats the comparison as case-insensitive, so "Racecar" and "racecar" both return True.',
    '["is_palindrome(\"Racecar\") returns True", "is_palindrome(\"Madam\") returns True", "is_palindrome(\"hello\") still returns False"]',
    '["Do not change the function signature", "Single-line fix preferred"]',
    'python', 'palindrome.py',
$code2$def is_palindrome(text):
    return text == text[::-1]
$code2$,
    'is_palindrome', 'easy',
    'Jordan Lee', 'intern', '#code-review',
    'quick question — is_palindrome("racecar") works but is_palindrome("Racecar") returns False even though it''s the same word. is this a bug or expected?',
    '[{"name": "Racecar is a palindrome", "args": ["Racecar"], "expected": true}, {"name": "Madam is a palindrome", "args": ["Madam"], "expected": true}, {"name": "racecar lowercase works", "args": ["racecar"], "expected": true}, {"name": "hello is not a palindrome", "args": ["hello"], "expected": false}]',
    'published'
  ) RETURNING id
)
INSERT INTO public.challenge_solutions (challenge_id, solution_code)
SELECT id,
$sol2$def is_palindrome(text):
    return text.lower() == text[::-1].lower()
$sol2$
FROM c;

-- ────────────────────────────────────────────────────────
-- 3. find_max — IndexError on empty list
-- ────────────────────────────────────────────────────────
WITH c AS (
  INSERT INTO public.challenges (
    title, description, expected_behavior,
    acceptance_criteria, constraints,
    language, file_name, broken_code, entry_function,
    difficulty, persona_name, persona_level, persona_channel, persona_message,
    test_cases, status
  ) VALUES (
    'find_max() crashes with an empty list',
    'The `find_max` function raises an `IndexError` when called with an empty list. It works correctly for non-empty lists, but the caller can pass an empty list and it should handle that gracefully.',
    'find_max([]) returns None instead of crashing; all non-empty list cases are unchanged.',
    '["find_max([]) returns None", "find_max([3, 1, 4, 1, 5]) returns 5", "Negative-number lists work correctly"]',
    '["Keep the function signature unchanged", "Return None for an empty list — do not raise"]',
    'python', 'utils.py',
$code3$def find_max(numbers):
    max_val = numbers[0]
    for n in numbers:
        if n > max_val:
            max_val = n
    return max_val
$code3$,
    'find_max', 'easy',
    'Casey Park', 'junior', '#help-needed',
    'getting an IndexError: list index out of range on find_max([]) — I thought lists handled empty cases but apparently not? what''s the cleanest fix here?',
    '[{"name": "empty list returns None", "args": [[]], "expected": null}, {"name": "finds max in mixed list", "args": [[3, 1, 4, 1, 5]], "expected": 5}, {"name": "all negatives", "args": [[-1, -5, -2]], "expected": -1}, {"name": "single element", "args": [[42]], "expected": 42}]',
    'published'
  ) RETURNING id
)
INSERT INTO public.challenge_solutions (challenge_id, solution_code)
SELECT id,
$sol3$def find_max(numbers):
    if not numbers:
        return None
    max_val = numbers[0]
    for n in numbers:
        if n > max_val:
            max_val = n
    return max_val
$sol3$
FROM c;

-- ────────────────────────────────────────────────────────
-- 4. fizzbuzz — condition order prevents "FizzBuzz"
-- ────────────────────────────────────────────────────────
WITH c AS (
  INSERT INTO public.challenges (
    title, description, expected_behavior,
    acceptance_criteria, constraints,
    language, file_name, broken_code, entry_function,
    difficulty, persona_name, persona_level, persona_channel, persona_message,
    test_cases, status
  ) VALUES (
    'fizzbuzz() never produces "FizzBuzz"',
    'The `fizzbuzz` function should append "FizzBuzz" for multiples of both 3 and 5, but multiples of 15 always show up as "Fizz" instead. The "FizzBuzz" branch is never reached.',
    'Numbers divisible by both 3 and 5 produce "FizzBuzz"; all other Fizz/Buzz/number rules are unchanged.',
    '["fizzbuzz(15)[14] is \"FizzBuzz\"", "fizzbuzz(5) still returns [\"1\",\"2\",\"Fizz\",\"4\",\"Buzz\"]", "Numbers not divisible by 3 or 5 are still plain strings"]',
    '["Keep the function signature unchanged", "Return a list of strings"]',
    'python', 'fizzbuzz.py',
$code4$def fizzbuzz(n):
    result = []
    for i in range(1, n + 1):
        if i % 3 == 0:
            result.append("Fizz")
        elif i % 5 == 0:
            result.append("Buzz")
        elif i % 15 == 0:
            result.append("FizzBuzz")
        else:
            result.append(str(i))
    return result
$code4$,
    'fizzbuzz', 'easy',
    'Alex Chen', 'intern', '#python-help',
    'my fizzbuzz never prints FizzBuzz — fizzbuzz(15) ends with "Fizz" instead of "FizzBuzz". I have the branch, it just never runs. any idea why?',
    '[{"name": "15 produces FizzBuzz", "args": [15], "expected": ["1","2","Fizz","4","Buzz","Fizz","7","8","Fizz","Buzz","11","Fizz","13","14","FizzBuzz"]}, {"name": "first 5 numbers", "args": [5], "expected": ["1","2","Fizz","4","Buzz"]}, {"name": "n=1", "args": [1], "expected": ["1"]}]',
    'published'
  ) RETURNING id
)
INSERT INTO public.challenge_solutions (challenge_id, solution_code)
SELECT id,
$sol4$def fizzbuzz(n):
    result = []
    for i in range(1, n + 1):
        if i % 15 == 0:
            result.append("FizzBuzz")
        elif i % 3 == 0:
            result.append("Fizz")
        elif i % 5 == 0:
            result.append("Buzz")
        else:
            result.append(str(i))
    return result
$sol4$
FROM c;

-- ────────────────────────────────────────────────────────
-- 5. celsius_to_fahrenheit — operator precedence bug
-- ────────────────────────────────────────────────────────
WITH c AS (
  INSERT INTO public.challenges (
    title, description, expected_behavior,
    acceptance_criteria, constraints,
    language, file_name, broken_code, entry_function,
    difficulty, persona_name, persona_level, persona_channel, persona_message,
    test_cases, status
  ) VALUES (
    'celsius_to_fahrenheit() returns wildly wrong values',
    'The `celsius_to_fahrenheit` function is supposed to apply the formula `C × 9/5 + 32`, but the result is completely off — 0°C gives 6.4 instead of 32, and 100°C gives 906.4 instead of 212. The formula is written on one line but the arithmetic isn''t evaluating in the right order.',
    'celsius_to_fahrenheit(0) returns 32.0, celsius_to_fahrenheit(100) returns 212.0, and celsius_to_fahrenheit(37) returns 98.6.',
    '["celsius_to_fahrenheit(0) == 32.0", "celsius_to_fahrenheit(100) == 212.0", "celsius_to_fahrenheit(37) == 98.6"]',
    '["Keep the function signature unchanged", "Fix the formula — do not rewrite the function"]',
    'python', 'temperature.py',
$code5$def celsius_to_fahrenheit(celsius):
    return celsius * 9 + 32 / 5
$code5$,
    'celsius_to_fahrenheit', 'easy',
    'Morgan Diaz', 'intern', '#help-needed',
    'my temperature converter is totally broken — celsius_to_fahrenheit(0) gives 6.4 and celsius_to_fahrenheit(100) gives 906.4. the formula looks right to me: C * 9 + 32 / 5. what am I missing?',
    '[{"name": "0C is 32F", "args": [0], "expected": 32.0}, {"name": "100C is 212F", "args": [100], "expected": 212.0}, {"name": "37C is 98.6F", "args": [37], "expected": 98.6}]',
    'published'
  ) RETURNING id
)
INSERT INTO public.challenge_solutions (challenge_id, solution_code)
SELECT id,
$sol5$def celsius_to_fahrenheit(celsius):
    return celsius * 9 / 5 + 32
$sol5$
FROM c;

-- ────────────────────────────────────────────────────────
-- 6. sum_of_squares — squares the total instead of each element
-- ────────────────────────────────────────────────────────
WITH c AS (
  INSERT INTO public.challenges (
    title, description, expected_behavior,
    acceptance_criteria, constraints,
    language, file_name, broken_code, entry_function,
    difficulty, persona_name, persona_level, persona_channel, persona_message,
    test_cases, status
  ) VALUES (
    'sum_of_squares() squares the total, not each number',
    'The `sum_of_squares` function should return the sum of each number squared — e.g. for [1, 2, 3] it should return 1² + 2² + 3² = 14. Instead it sums the list first and then squares the total, giving (1+2+3)² = 36.',
    'sum_of_squares returns the sum of the squares of each individual element, not the square of their sum.',
    '["sum_of_squares([1, 2, 3]) returns 14", "sum_of_squares([3, 4]) returns 25", "sum_of_squares([0]) returns 0"]',
    '["Keep the function signature unchanged"]',
    'python', 'math_utils.py',
$code6$def sum_of_squares(numbers):
    total = sum(numbers)
    return total ** 2
$code6$,
    'sum_of_squares', 'easy',
    'Riley Kim', 'junior', '#code-review',
    'sum_of_squares([1,2,3]) is giving me 36 but I expected 14. I think it''s squaring something in the wrong order but I can''t see it. anyone?',
    '[{"name": "1+4+9 equals 14", "args": [[1, 2, 3]], "expected": 14}, {"name": "3-4-5 triangle: 9+16 equals 25", "args": [[3, 4]], "expected": 25}, {"name": "zero squared is zero", "args": [[0]], "expected": 0}, {"name": "single element", "args": [[5]], "expected": 25}]',
    'published'
  ) RETURNING id
)
INSERT INTO public.challenge_solutions (challenge_id, solution_code)
SELECT id,
$sol6$def sum_of_squares(numbers):
    return sum(n ** 2 for n in numbers)
$sol6$
FROM c;

commit;
