from typing import Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field

Item = Literal[
    "blanket", "quilt", "sweater", "jacket_child", "jacket_adult",
    "socks", "cap", "thermal", "mattress", "other",
]  # fmt: skip


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ClaimRequest(_Strict):
    volunteerId: str = Field(min_length=1, max_length=64)
    volunteerName: str = Field(min_length=1, max_length=40)
    qty: int = Field(ge=1, le=500)


class DeliveredRequest(_Strict):
    volunteerId: str = Field(min_length=1, max_length=64)


class ApproveNeed(_Strict):
    item: Item
    itemLabel: str = Field(min_length=1, max_length=60)
    quantity: int = Field(ge=1, le=500)
    forWhom: str | None = Field(default=None, max_length=60)
    deadline: AwareDatetime


class ApproveRequest(_Strict):
    draftId: str
    needs: list[ApproveNeed] = Field(min_length=1, max_length=10)


class IntakeRequest(_Strict):
    shelterId: str
    text: str = Field(min_length=1, max_length=2000)


def derive_status(remaining: int, pending: int) -> str:
    if remaining > 0:
        return "OPEN"
    return "COVERED" if pending > 0 else "DONE"


class DraftNeed(BaseModel):
    item: Item
    item_label: str = Field(description="Short English label, e.g. 'Children's jackets'")
    quantity: int | None = Field(default=None, ge=1, le=500)
    for_whom: str | None = Field(default=None, description="e.g. children, women, elderly")
    deadline_local: str | None = Field(
        default=None, pattern=r"^\d{2}:\d{2}$", description="24-hour HH:MM in IST, as stated"
    )
    confidence: Literal["high", "medium", "low"]


class IntakeResult(BaseModel):
    language: Literal["english", "hindi", "hinglish", "other"]
    shelter_hint: str | None = None
    needs: list[DraftNeed] = Field(max_length=10)
    questions: list[str] = Field(
        default_factory=list,
        max_length=3,
        description="Questions for the coordinator when something is unclear",
    )
