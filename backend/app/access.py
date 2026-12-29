"""The one place that decides who can read a document."""

# Change this list to match the organisation.
DEPARTMENTS = ["Computer Science", "Commerce", "Administration"]

# Use this in every query that reads documents (with "documents d"), together
# with access_values(user). A document with no department is for everyone whose
# role is allowed. Admins can read all departments.
CAN_READ = """(
    %(role)s = ANY(d.allowed_roles)
    AND (d.department IS NULL OR d.department = %(department)s OR %(role)s = 'admin')
)"""


def access_values(user: dict) -> dict:
    return {"role": user["role"], "department": user["department"]}
