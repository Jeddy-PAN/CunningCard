import { SecurityQuestionId, type SecurityQuestionOption } from "@cunning-card/shared";

export const securityQuestions: SecurityQuestionOption[] = [
  {
    id: SecurityQuestionId.PrimarySchoolName,
    label: "你小学的名称是？",
  },
  {
    id: SecurityQuestionId.FavoriteTeacherSurname,
    label: "你最喜欢的老师姓什么？",
  },
  {
    id: SecurityQuestionId.FirstPetName,
    label: "你第一只宠物的名字是？",
  },
  {
    id: SecurityQuestionId.MemorableFriendName,
    label: "你印象最深的一位朋友名字是？",
  },
  {
    id: SecurityQuestionId.FavoriteBookName,
    label: "你最喜欢的一本书名字是？",
  },
  {
    id: SecurityQuestionId.FavoriteChildhoodCharacter,
    label: "你童年最喜欢的动画角色是？",
  },
];
