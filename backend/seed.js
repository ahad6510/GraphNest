// backend/seed.js
const Assessment = require('./models/Assessment');
const mongoose = require('mongoose');
require('dotenv').config();
const Question = require('./models/Question');

const questions = [
  // --- 1. TWO SUM ---
  {
    id: 1,
    title: "1. Two Sum",
    slug: "two-sum",
    difficulty: "Easy",
    description: `Given an array of integers \`nums\` and an integer \`target\`, return indices of the two numbers such that they add up to \`target\`.

You may assume that each input would have exactly one solution, and you may not use the same element twice.

You can return the answer in any order.`,
    examples: [
      { id: 1, input: "nums = [2,7,11,15], target = 9", output: "[0,1]", explanation: "Because nums[0] + nums[1] == 9, we return [0, 1]." },
      { id: 2, input: "nums = [3,2,4], target = 6", output: "[1,2]", explanation: "" },
      { id: 3, input: "nums = [3,3], target = 6", output: "[0,1]", explanation: "" }
    ],
    constraints: [
      "2 <= nums.length <= 10^4",
      "-10^9 <= nums[i] <= 10^9",
      "-10^9 <= target <= 10^9",
      "Only one valid answer exists."
    ],
    templates: {
      cpp: `class Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        // Write your C++ logic here\n        \n    }\n};`,
      python: `class Solution:\n    def twoSum(self, nums: List[int], target: int) -> List[int]:\n        # Write your Python logic here\n        pass`,
      javascript: `/**\n * @param {number[]} nums\n * @param {number} target\n * @return {number[]}\n */\nvar twoSum = function(nums, target) {\n    // Write your JavaScript logic here\n    \n};`
    },
    testCases: []
  },

  // --- 2. THREE SUM ---
  {
    id: 2,
    title: "2. 3Sum",
    slug: "3sum",
    difficulty: "Medium",
    description: `Given an integer array \`nums\`, return all the triplets \`[nums[i], nums[j], nums[k]]\` such that \`i != j\`, \`i != k\`, and \`j != k\`, and \`nums[i] + nums[j] + nums[k] == 0\`.

Notice that the solution set must not contain duplicate triplets.`,
    examples: [
      { id: 1, input: "nums = [-1,0,1,2,-1,-4]", output: "[[-1,-1,2],[-1,0,1]]", explanation: "The distinct triplets are [-1,0,1] and [-1,-1,2]." },
      { id: 2, input: "nums = [0,1,1]", output: "[]", explanation: "The only possible triplet does not sum up to 0." },
      { id: 3, input: "nums = [0,0,0]", output: "[[0,0,0]]", explanation: "The only possible triplet sums up to 0." }
    ],
    constraints: [
      "3 <= nums.length <= 3000",
      "-10^5 <= nums[i] <= 10^5"
    ],
    templates: {
      cpp: `class Solution {\npublic:\n    vector<vector<int>> threeSum(vector<int>& nums) {\n        // Write your C++ logic here\n        \n    }\n};`,
      python: `class Solution:\n    def threeSum(self, nums: List[int]) -> List[List[int]]:\n        # Write your Python logic here\n        pass`,
      javascript: `/**\n * @param {number[]} nums\n * @return {number[][]}\n */\nvar threeSum = function(nums) {\n    // Write your JavaScript logic here\n    \n};`
    },
    testCases: []
  },

  // --- 3. MERGE INTERVALS ---
  {
    id: 3,
    title: "3. Merge Intervals",
    slug: "merge-intervals",
    difficulty: "Medium",
    description: `Given an array of intervals where \`intervals[i] = [starti, endi]\`, merge all overlapping intervals, and return an array of the non-overlapping intervals that cover all the intervals in the input.`,
    examples: [
      { id: 1, input: "intervals = [[1,3],[2,6],[8,10],[15,18]]", output: "[[1,6],[8,10],[15,18]]", explanation: "Since intervals [1,3] and [2,6] overlap, merge them into [1,6]." },
      { id: 2, input: "intervals = [[1,4],[4,5]]", output: "[[1,5]]", explanation: "Intervals [1,4] and [4,5] are considered overlapping." },
      { id: 3, input: "intervals = [[4,7],[1,4]]", output: "[[1,7]]", explanation: "Intervals [1,4] and [4,7] are considered overlapping." }
    ],
    constraints: [
      "1 <= intervals.length <= 10^4",
      "intervals[i].length == 2",
      "0 <= starti <= endi <= 10^4"
    ],
    templates: {
      cpp: `class Solution {\npublic:\n    vector<vector<int>> merge(vector<vector<int>>& intervals) {\n        // Write your C++ logic here\n        \n    }\n};`,
      python: `class Solution:\n    def merge(self, intervals: List[List[int]]) -> List[List[int]]:\n        # Write your Python logic here\n        pass`,
      javascript: `/**\n * @param {number[][]} intervals\n * @return {number[][]}\n */\nvar merge = function(intervals) {\n    // Write your JavaScript logic here\n    \n};`
    },
    testCases: []
  },

  // --- 4. PASCAL'S TRIANGLE II ---
  {
    id: 4,
    title: "4. Pascal's Triangle II",
    slug: "pascals-triangle-ii",
    difficulty: "Easy",
    description: `Given an integer \`rowIndex\`, return the \`rowIndex\`th (0-indexed) row of Pascal's triangle.

In Pascal's triangle, each number is the sum of the two numbers directly above it.`,
    examples: [
      { id: 1, input: "rowIndex = 3", output: "[1,3,3,1]", explanation: "" },
      { id: 2, input: "rowIndex = 0", output: "[1]", explanation: "" },
      { id: 3, input: "rowIndex = 1", output: "[1,1]", explanation: "" }
    ],
    constraints: [
      "0 <= rowIndex <= 33"
    ],
    templates: {
      cpp: `class Solution {\npublic:\n    vector<int> getRow(int rowIndex) {\n        // Write your C++ logic here\n        \n    }\n};`,
      python: `class Solution:\n    def getRow(self, rowIndex: int) -> List[int]:\n        # Write your Python logic here\n        pass`,
      javascript: `/**\n * @param {number} rowIndex\n * @return {number[]}\n */\nvar getRow = function(rowIndex) {\n    // Write your JavaScript logic here\n    \n};`
    },
    testCases: []
  },

  // --- 5. SPIRAL MATRIX II ---
  {
    id: 5,
    title: "5. Spiral Matrix II",
    slug: "spiral-matrix-ii",
    difficulty: "Medium",
    description: `Given a positive integer \`n\`, generate an \`n x n\` matrix filled with elements from \`1\` to \`n^2\` in spiral order.`,
    examples: [
      { id: 1, input: "n = 3", output: "[[1,2,3],[8,9,4],[7,6,5]]", explanation: "" },
      { id: 2, input: "n = 1", output: "[[1]]", explanation: "" }
    ],
    constraints: [
      "1 <= n <= 20"
    ],
    templates: {
      cpp: `class Solution {\npublic:\n    vector<vector<int>> generateMatrix(int n) {\n        // Write your C++ logic here\n        \n    }\n};`,
      python: `class Solution:\n    def generateMatrix(self, n: int) -> List[List[int]]:\n        # Write your Python logic here\n        pass`,
      javascript: `/**\n * @param {number} n\n * @return {number[][]}\n */\nvar generateMatrix = function(n) {\n    // Write your JavaScript logic here\n    \n};`
    },
    testCases: []
  },

  // --- 6. REARRANGE ARRAY ELEMENTS BY SIGN ---
  {
    id: 6,
    title: "6. Rearrange Array Elements by Sign",
    slug: "rearrange-array-elements-by-sign",
    difficulty: "Medium",
    description: `You are given a 0-indexed integer array \`nums\` of even length consisting of an equal number of positive and negative integers.

You should return the array of \`nums\` such that the array follows the given conditions:
1. Every consecutive pair of integers have opposite signs.
2. For all integers with the same sign, the order in which they were present in \`nums\` is preserved.
3. The rearranged array begins with a positive integer.

Return the modified array after rearranging the elements to satisfy the aforementioned conditions.`,
    examples: [
      { id: 1, input: "nums = [3,1,-2,-5,2,-4]", output: "[3,-2,1,-5,2,-4]", explanation: "The positive integers in nums are [3,1,2]. The negative integers are [-2,-5,-4]. The only possible way to rearrange them is [3,-2,1,-5,2,-4]." },
      { id: 2, input: "nums = [-1,1]", output: "[1,-1]", explanation: "1 is the only positive integer and -1 the only negative integer in nums." }
    ],
    constraints: [
      "2 <= nums.length <= 2 * 10^5",
      "nums.length is even",
      "1 <= |nums[i]| <= 10^5",
      "nums consists of equal number of positive and negative integers."
    ],
    templates: {
      cpp: `class Solution {\npublic:\n    vector<int> rearrangeArray(vector<int>& nums) {\n        // Write your C++ logic here\n        \n    }\n};`,
      python: `class Solution:\n    def rearrangeArray(self, nums: List[int]) -> List[int]:\n        # Write your Python logic here\n        pass`,
      javascript: `/**\n * @param {number[]} nums\n * @return {number[]}\n */\nvar rearrangeArray = function(nums) {\n    // Write your JavaScript logic here\n    \n};`
    },
    testCases: []
  },

  // --- 7. HOUSE ROBBER ---
  {
    id: 7,
    title: "7. House Robber",
    slug: "house-robber",
    difficulty: "Medium",
    description: `You are a professional robber planning to rob houses along a street. Each house has a certain amount of money stashed, the only constraint stopping you from robbing each of them is that adjacent houses have security systems connected and it will automatically contact the police if two adjacent houses were broken into on the same night.

Given an integer array \`nums\` representing the amount of money of each house, return the maximum amount of money you can rob tonight without alerting the police.`,
    examples: [
      { id: 1, input: "nums = [1,2,3,1]", output: "4", explanation: "Rob house 1 (money = 1) and then rob house 3 (money = 3). Total = 1 + 3 = 4." },
      { id: 2, input: "nums = [2,7,9,3,1]", output: "12", explanation: "Rob house 1 (money = 2), rob house 3 (money = 9) and rob house 5 (money = 1). Total = 2 + 9 + 1 = 12." }
    ],
    constraints: [
      "1 <= nums.length <= 100",
      "0 <= nums[i] <= 400"
    ],
    templates: {
      cpp: `class Solution {\npublic:\n    int rob(vector<int>& nums) {\n        // Write your C++ logic here\n        \n    }\n};`,
      python: `class Solution:\n    def rob(self, nums: List[int]) -> int:\n        # Write your Python logic here\n        pass`,
      javascript: `/**\n * @param {number[]} nums\n * @return {number}\n */\nvar rob = function(nums) {\n    // Write your JavaScript logic here\n    \n};`
    },
    testCases: []
  },

  // --- 8. TARGET SUM ---
  {
    id: 8,
    title: "8. Target Sum",
    slug: "target-sum",
    difficulty: "Medium",
    description: `You are given an integer array \`nums\` and an integer \`target\`.

You want to build an expression out of \`nums\` by adding one of the symbols \`'+'\` and \`'-'\` before each integer in \`nums\` and then concatenate all the integers.

Return the number of different expressions that you can build, which evaluates to \`target\`.`,
    examples: [
      { id: 1, input: "nums = [1,1,1,1,1], target = 3", output: "5", explanation: "There are 5 ways to assign symbols to make the sum of nums be target 3." },
      { id: 2, input: "nums = [1], target = 1", output: "1", explanation: "" }
    ],
    constraints: [
      "1 <= nums.length <= 20",
      "0 <= nums[i] <= 1000",
      "0 <= sum(nums[i]) <= 1000",
      "-1000 <= target <= 1000"
    ],
    templates: {
      cpp: `class Solution {\npublic:\n    int findTargetSumWays(vector<int>& nums, int target) {\n        // Write your C++ logic here\n        \n    }\n};`,
      python: `class Solution:\n    def findTargetSumWays(self, nums: List[int], target: int) -> int:\n        # Write your Python logic here\n        pass`,
      javascript: `/**\n * @param {number[]} nums\n * @param {number} target\n * @return {number}\n */\nvar findTargetSumWays = function(nums, target) {\n    // Write your JavaScript logic here\n    \n};`
    },
    testCases: []
  }
];

const seedDatabase = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB. Preparing to seed...');

    await Question.deleteMany({});
    console.log('Cleared existing database entries.');

    await Question.insertMany(questions);
    await Assessment.deleteMany({});
    await Assessment.insertMany([
      {
        code: 'GN-2026',
        title: 'SDE Technical Assessment - Round 1',
        createdByEmail: 'khanahad6510@gmail.com',
        questionSlugs: ['two-sum', '3sum', 'merge-intervals'],
        durationMinutes: 70,
        passingCount: 2,
        isActive: true
      },
      {
        code: 'BAGU-2026',
        title: 'SDE Technical Assessment - BAGU',
        createdByEmail: 'khanahad6510@gmail.com',
        questionSlugs: [
          'pascals-triangle-ii',
          'spiral-matrix-ii',
          'rearrange-array-elements-by-sign',
          'house-robber',
          'target-sum'
        ],
        durationMinutes: 70,
        passingCount: 4,
        isActive: true
      }
    ]);

    console.log('SUCCESS: Created interview codes GN-2026 (3 Qs, pass 2) and BAGU-2026 (5 Qs, pass 4)!');
    console.log(`SUCCESS: ${questions.length} questions injected into the database!`);

    mongoose.disconnect();
  } catch (error) {
    console.error('Error seeding database:', error);
    process.exit(1);
  }
};

seedDatabase();