/**
 * Problems that open in the three-panel canvas workspace. They are rolled out one section at a time,
 * and each batch is reviewed before the next begins.
 */
export const CANVAS_SLUGS: ReadonlySet<string> = new Set([
  // Select
  "recyclable-and-low-fat-products",
  "find-customer-referee",
  "big-countries",
  "article-views-i",
  "invalid-tweets",
  // Basic joins
  "replace-employee-id-with-the-unique-identifier",
  "product-sales-analysis-i",
  "customer-who-visited-but-did-not-make-any-transactions",
  "rising-temperature",
  "average-time-of-process-per-machine",
  "employee-bonus",
  "students-and-examinations",
  "confirmation-rate",
  "managers-with-at-least-5-direct-reports",
  // Basic aggregate functions
  "not-boring-movies",
  "average-selling-price",
  "project-employees-i",
  "percentage-of-users-attended-a-contest",
  "queries-quality-and-percentage",
  "monthly-transactions-i",
  "immediate-food-delivery-ii",
  "game-play-analysis-iv",
  // Sorting and grouping
  "number-of-unique-subjects-taught-by-each-teacher",
  "user-activity-for-the-past-30-days-i",
  "product-sales-analysis-iii",
  "classes-with-at-least-5-students",
  "find-followers-count",
  "biggest-single-number",
  "customers-who-bought-all-products",
  // Advanced select and joins
  "the-number-of-employees-which-report-to-each-employee",
  "primary-department-for-each-employee",
  "triangle-judgement",
  "consecutive-numbers",
  "product-price-at-a-given-date",
  "last-person-to-fit-in-the-bus",
  "count-salary-categories",
  // Subqueries
  "employees-whose-manager-left-the-company",
  "exchange-seats",
  "movie-rating",
  "restaurant-growth",
  "friend-requests-ii-who-has-the-most-friends",
  "investments-in-2016",
  "department-top-three-salaries",
  // Advanced string functions, regex and clauses
  "fix-names-in-a-table",
  "patients-with-a-condition",
  "delete-duplicate-emails",
  "second-highest-salary",
  "group-sold-products-by-the-date",
  "list-the-products-ordered-in-a-period",
  "find-users-with-valid-e-mails",
]);
