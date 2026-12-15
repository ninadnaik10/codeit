import asyncio

from app.db import ensure_indexes, get_db

PROBLEMS = [
    {
        "_id": "sum-two-numbers",
        "title": "Sum of Two Numbers",
        "description": "Read two integers `a` and `b` separated by a space. Print `a + b`.",
        "testCases": [
            {"input": "1 2", "expectedOutput": "3", "hidden": False},
            {"input": "-5 10", "expectedOutput": "5", "hidden": False},
            {"input": "1000000 2000000", "expectedOutput": "3000000", "hidden": True},
        ],
        "groupId": None,
    },
    {
        "_id": "reverse-string",
        "title": "Reverse a String",
        "description": "Read a single line and print it reversed.",
        "testCases": [
            {"input": "hello", "expectedOutput": "olleh", "hidden": False},
            {"input": "CodeIt", "expectedOutput": "tIedoC", "hidden": False},
            {"input": "racecar", "expectedOutput": "racecar", "hidden": True},
        ],
        "groupId": None,
    },
    {
        "_id": "fizzbuzz",
        "title": "FizzBuzz",
        "description": (
            "Read `n`. For each `i` from 1 to `n`, print `Fizz` if divisible by 3, "
            "`Buzz` if by 5, `FizzBuzz` if by both, else `i`. One per line."
        ),
        "testCases": [
            {"input": "5", "expectedOutput": "1\n2\nFizz\n4\nBuzz", "hidden": False},
            {
                "input": "15",
                "expectedOutput": "1\n2\nFizz\n4\nBuzz\nFizz\n7\n8\nFizz\nBuzz\n11\nFizz\n13\n14\nFizzBuzz",
                "hidden": True,
            },
        ],
        "groupId": None,
    },
]


async def seed(db=None) -> int:
    db = db if db is not None else get_db()
    await ensure_indexes(db)
    for p in PROBLEMS:
        await db.problems.replace_one({"_id": p["_id"]}, p, upsert=True)
    return len(PROBLEMS)


if __name__ == "__main__":
    print(f"Seeded {asyncio.run(seed())} problems")
